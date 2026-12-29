// services/api.ts
import { isExpectedFailureCode } from '../libs/error-codes';
import axios from 'axios';
import type { DocumentNode } from 'graphql';
import type { OperationVariables } from '@apollo/client';
import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { Config } from '../libs/config';
import { AuthCredentials, AuthResponse, Chat, User } from '../libs/types';
import { replaceTokenIfSessionUnchanged, TokenStore, TokenSwapResult } from '../libs/token-swap';
import { storageService } from './storage';
import { forgetPushBeforeSignOut } from './push-notifications';
import type { FileUpload } from '../libs/uploads';
import { apolloClient } from '../libs/apollo-client';
import {
  GET_CHATS,
  CREATE_CHAT,
  LOGIN_MUTATION,
  REGISTER_MUTATION,
  ME_QUERY,
  UPDATE_PROFILE_MUTATION,
  CHANGE_PASSWORD_MUTATION,
  SIGN_OUT_OTHER_SESSIONS_MUTATION,
  FACE_SERVICE_STATUS,
  LOGIN_WITH_FACE,
  GET_VOICE_LOGIN_CHALLENGE,
  LOGIN_WITH_VOICE,
} from './graphql/operations';

const authTokenStore: TokenStore = {
  get: () => storageService.getAuthToken(),
  set: (token) => storageService.replaceAuthToken(token),
};

interface ChangePasswordResult {
  success: boolean;
  message: string;
  // A password change ends every earlier session; this one keeps this device signed in.
  token?: string | null;
  // What happened to this device's own session after the change (set by changePassword below).
  sessionSwap?: TokenSwapResult;
}

interface FaceServiceStatus {
  isOnline: boolean;
  registeredFacesCount: number;
  message: string;
}

interface FaceLoginResult {
  success: boolean;
  token?: string | null;
  user?: User | null;
  message: string;
}

// Mirrors the backend MessageInput type.
interface MessageInput {
  role: string;
  content: string;
  imageUrl?: string;
  fileName?: string;
  fileUri?: string;
  fileMimeType?: string;
}

function operationNameOf(operation: DocumentNode): string {
  const definition = operation.definitions[0];
  return definition?.kind === 'OperationDefinition' && definition.name
    ? definition.name.value
    : 'AnonymousOperation';
}

// An error with a message a user can act on, plus the server's error code when there is one,
// so callers can tell a rejected session (UNAUTHENTICATED) from an outage.
export class ApiError extends Error {
  constructor(
    message: string,
    readonly code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Apollo cancels in-flight queries when a rejected session clears the cache.
const STORE_RESET_MESSAGE = /store reset while query was in flight/i;

// Turns an Apollo error into a message a user can act on.
export function toUserFacingError(error: unknown): ApiError {
  if (CombinedGraphQLErrors.is(error)) {
    const first = error.errors[0];
    return new ApiError(
      first?.message || 'GraphQL request failed',
      first?.extensions?.code as string
    );
  }
  if (error instanceof Error && STORE_RESET_MESSAGE.test(error.message)) {
    return new ApiError('Your session has ended. Please sign in again.', 'UNAUTHENTICATED');
  }
  return new ApiError('Network error: Unable to connect to server. Please check your connection.');
}

// Logs the operation name and outcome only: variables and results can hold passwords and tokens.
function logOperationFailure(operationName: string, error: unknown) {
  const reason = error instanceof Error ? error.message : String(error);
  console.error(`GraphQL ${operationName} failed: ${reason}`);
}

function requireApolloClient() {
  if (!apolloClient) {
    throw new Error('GraphQL client is not available');
  }
  return apolloClient;
}

class ApiService {
  private client;

  constructor() {
    this.client = axios.create({
      baseURL: Config.API_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    this.client.interceptors.request.use(
      async (config) => {
        const token = await storageService.getAuthToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          this.handleUnauthorized();
        }
        return Promise.reject(error);
      }
    );
  }

  private async handleUnauthorized() {
    await storageService.clearAuth();
    console.warn('User unauthorized, redirect to login');
  }

  private async executeQuery<T>(query: DocumentNode, variables?: OperationVariables): Promise<T> {
    const operationName = operationNameOf(query);
    try {
      const result = await requireApolloClient().query<T>({
        query,
        variables,
        fetchPolicy: 'network-only',
      });
      // The client's errorPolicy is 'all', so errors arrive on the result instead of being thrown.
      if (result.error) throw result.error;
      if (!result.data) throw new Error('No data returned from query');
      return result.data as T;
    } catch (error) {
      const apiError = toUserFacingError(error);
      // A failure the server explained reaches the user through the caller; only the rest
      // (network, unexpected codes) is logged as an error.
      if (!isExpectedFailureCode(apiError.code)) logOperationFailure(operationName, error);
      throw apiError;
    }
  }

  private async executeMutation<T>(
    mutation: DocumentNode,
    variables?: OperationVariables
  ): Promise<T> {
    const operationName = operationNameOf(mutation);
    try {
      const result = await requireApolloClient().mutate<T>({ mutation, variables });
      if (result.error) throw result.error;
      if (!result.data) throw new Error('No data returned from mutation');
      return result.data as T;
    } catch (error) {
      const apiError = toUserFacingError(error);
      // A failure the server explained reaches the user through the caller; only the rest
      // (network, unexpected codes) is logged as an error.
      if (!isExpectedFailureCode(apiError.code)) logOperationFailure(operationName, error);
      throw apiError;
    }
  }

  // Auth Methods
  async login(credentials: AuthCredentials): Promise<AuthResponse> {
    const data = await this.executeMutation<{ login: AuthResponse }>(LOGIN_MUTATION, {
      ...credentials,
    });
    if (!data.login) {
      throw new Error('Invalid login response structure');
    }

    await storageService.setAuthToken(data.login.token);
    return { user: data.login.user, token: data.login.token };
  }

  async register(credentials: AuthCredentials & { name: string }): Promise<AuthResponse> {
    const data = await this.executeMutation<{ register: AuthResponse }>(REGISTER_MUTATION, {
      ...credentials,
    });
    if (!data.register) {
      throw new Error('Invalid registration response structure');
    }

    await storageService.setAuthToken(data.register.token);
    return { user: data.register.user, token: data.register.token };
  }

  async getCurrentUser(): Promise<User> {
    const data = await this.executeQuery<{ me: User }>(ME_QUERY);
    if (!data.me) {
      throw new Error('Invalid user data response');
    }
    return data.me;
  }

  // Changing the email also needs the current password; the server checks it.
  async updateProfile(updates: {
    name?: string;
    email?: string;
    currentPassword?: string;
  }): Promise<User> {
    const data = await this.executeMutation<{ updateProfile: User }>(
      UPDATE_PROFILE_MUTATION,
      updates
    );
    if (!data.updateProfile) {
      throw new Error('Invalid profile update response');
    }
    return data.updateProfile;
  }

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<ChangePasswordResult> {
    const tokenBefore = await storageService.getAuthToken();
    const data = await this.executeMutation<{ changePassword: ChangePasswordResult }>(
      CHANGE_PASSWORD_MUTATION,
      { currentPassword, newPassword }
    );
    if (!data.changePassword) {
      throw new Error('Invalid password change response');
    }
    // The token in use was just revoked by the server, so swap in the fresh one before
    // anything else makes a request.
    if (data.changePassword.success && data.changePassword.token) {
      // The password did change, so a failed write is not a failed change. The old token is dead,
      // so the next request sends the user to Sign In, where the new password works; the screen
      // says so (see mustSignInAgain).
      const sessionSwap = await replaceTokenIfSessionUnchanged(
        tokenBefore,
        data.changePassword.token,
        authTokenStore
      );
      return { ...data.changePassword, sessionSwap };
    }
    return data.changePassword;
  }

  // Ends every session except this one. The token in use was just revoked by the server, so the
  // fresh one it returns must be stored before anything else makes a request. The result says
  // whether this device kept its session: 'session_changed' means the user signed out while the
  // request ran, so nothing is stored and they stay signed out.
  async signOutOtherSessions(): Promise<TokenSwapResult> {
    const tokenBefore = await storageService.getAuthToken();
    const data = await this.executeMutation<{
      signOutOtherSessions: { success: boolean; message: string; token: string };
    }>(SIGN_OUT_OTHER_SESSIONS_MUTATION);
    if (!data.signOutOtherSessions?.token) {
      throw new Error('Invalid sign out response');
    }
    return replaceTokenIfSessionUnchanged(
      tokenBefore,
      data.signOutOtherSessions.token,
      authTokenStore
    );
  }

  // Chat Operations
  async getUserChats(userId: string): Promise<Chat[]> {
    const data = await this.executeQuery<{ chats: Chat[] }>(GET_CHATS, { userId });
    return data.chats ?? [];
  }

  async createChat(userId: string, title?: string, messages: MessageInput[] = []): Promise<Chat> {
    const data = await this.executeMutation<{ createChat: Chat }>(CREATE_CHAT, {
      userId,
      title,
      messages,
    });
    if (!data.createChat) {
      throw new Error('Invalid create chat response');
    }
    return data.createChat;
  }

  // Face Recognition
  async checkFaceServiceStatus(): Promise<FaceServiceStatus> {
    try {
      const data = await this.executeQuery<{ faceServiceStatus: FaceServiceStatus }>(
        FACE_SERVICE_STATUS
      );
      return (
        data.faceServiceStatus ?? {
          isOnline: false,
          registeredFacesCount: 0,
          message: 'Service unavailable',
        }
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Service unavailable';
      return { isOnline: false, registeredFacesCount: 0, message };
    }
  }

  // Signs in with a photo of the face. A face the server does not recognise, or a face service
  // that is offline, is answered with success false and a message for the user, not an error.
  async loginWithFace(image: FileUpload): Promise<AuthResponse> {
    const data = await this.executeMutation<{ loginWithFace: FaceLoginResult }>(LOGIN_WITH_FACE, {
      image,
    });
    const result = data.loginWithFace;
    if (!result) {
      throw new Error('Invalid face login response');
    }
    if (!result.success || !result.token || !result.user) {
      throw new Error(
        result.message || 'Your face was not recognised. Try again or use your password.'
      );
    }

    await storageService.setAuthToken(result.token);
    return { user: result.user, token: result.token };
  }

  // Voice ID sign-in, step 1: a code to read aloud. The server answers an unknown email and an
  // account without Voice ID with the same message, so neither can be told apart.
  async getVoiceLoginChallenge(email: string): Promise<string> {
    const data = await this.executeQuery<{ getVoiceLoginChallenge: string }>(
      GET_VOICE_LOGIN_CHALLENGE,
      { email: email.trim() }
    );
    if (!data.getVoiceLoginChallenge) throw new Error('No voice code came back');
    return data.getVoiceLoginChallenge;
  }

  // Voice ID sign-in, step 2: the recording of the code, read in the user's voice.
  async loginWithVoice(
    email: string,
    challengeCode: string,
    audio: FileUpload
  ): Promise<AuthResponse> {
    const data = await this.executeMutation<{ loginWithVoice: AuthResponse }>(LOGIN_WITH_VOICE, {
      email: email.trim(),
      challengeCode,
      audio,
    });
    if (!data.loginWithVoice?.token || !data.loginWithVoice.user) {
      throw new Error('Invalid voice login response');
    }
    await storageService.setAuthToken(data.loginWithVoice.token);
    return { user: data.loginWithVoice.user, token: data.loginWithVoice.token };
  }

  // Utility Methods
  // Clears the stored login and the Apollo cache so the next user on this device sees none of it.
  async logout(): Promise<void> {
    // While the sign-in token still works, so the server can stop sending to this phone.
    await forgetPushBeforeSignOut();
    await storageService.clearAuth();
    await apolloClient?.clearStore();
  }

  async isAuthenticated(): Promise<boolean> {
    const token = await storageService.getAuthToken();
    return !!token;
  }

  async healthCheck() {
    try {
      const response = await this.client.get('/health');
      return response.data;
    } catch {
      throw new Error('Service unavailable');
    }
  }
}

export const apiService = new ApiService();
