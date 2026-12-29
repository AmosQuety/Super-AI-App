import { gql } from '@apollo/client';

export const LOGIN_MUTATION = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      user {
        id
        email
        name
        role
        avatarUrl
        lastLoginAt
        isActive
        hasFaceRegistered
        createdAt
        updatedAt
      }
      token
    }
  }
`;

export const REGISTER_MUTATION = gql`
  mutation Register($email: String!, $password: String!, $name: String) {
    register(email: $email, password: $password, name: $name) {
      user {
        id
        email
        name
        role
        avatarUrl
        lastLoginAt
        isActive
        hasFaceRegistered
        createdAt
        updatedAt
      }
      token
    }
  }
`;

export const ME_QUERY = gql`
  query Me {
    me {
      id
      email
      name
      role
      avatarUrl
      lastLoginAt
      isActive
      hasFaceRegistered
      createdAt
      updatedAt
    }
  }
`;

export const UPDATE_PROFILE_MUTATION = gql`
  mutation UpdateProfile($name: String, $email: String, $currentPassword: String) {
    updateProfile(name: $name, email: $email, currentPassword: $currentPassword) {
      id
      email
      name
      role
      avatarUrl
      lastLoginAt
      isActive
      hasFaceRegistered
      createdAt
      updatedAt
    }
  }
`;

export const CHANGE_PASSWORD_MUTATION = gql`
  mutation ChangePassword($currentPassword: String!, $newPassword: String!) {
    changePassword(currentPassword: $currentPassword, newPassword: $newPassword) {
      success
      message
      token
    }
  }
`;

export const SIGN_OUT_OTHER_SESSIONS_MUTATION = gql`
  mutation SignOutOtherSessions {
    signOutOtherSessions {
      success
      message
      token
    }
  }
`;

export const GET_CHATS = gql`
  query GetChats($userId: ID!) {
    chats(userId: $userId) {
      id
      title
      userId
      createdAt
      updatedAt
    }
  }
`;

export const RECENT_CHATS = gql`
  query RecentChats($userId: ID!) {
    chats(userId: $userId) {
      id
      title
      updatedAt
    }
  }
`;

export const CREATE_CHAT = gql`
  mutation CreateChat($userId: ID!, $title: String, $messages: [MessageInput!]!) {
    createChat(userId: $userId, title: $title, messages: $messages) {
      id
      title
      userId
      createdAt
      updatedAt
      messages {
        id
        role
        content
        imageUrl
        fileName
        fileUri
        fileMimeType
        createdAt
        updatedAt
      }
    }
  }
`;

export const FACE_SERVICE_STATUS = gql`
  query FaceServiceStatus {
    faceServiceStatus {
      isOnline
      registeredFacesCount
      message
    }
  }
`;

export const LOGIN_WITH_FACE = gql`
  mutation LoginWithFace($image: Upload!) {
    loginWithFace(image: $image) {
      success
      token
      user {
        id
        email
        name
        role
        avatarUrl
        lastLoginAt
        isActive
        hasFaceRegistered
        createdAt
        updatedAt
      }
      message
    }
  }
`;

export const GET_MY_TASKS = gql`
  query GetMyTasks($limit: Int, $includeArchived: Boolean) {
    myTasks(limit: $limit, includeArchived: $includeArchived) {
      id
      feature
      status
      progress
      metadata
      createdAt
      updatedAt
    }
  }
`;

// The signed-in account's own security events. The server ignores userId for non-admins, so the
// app never sends it: this screen is about the person holding the phone.
export const GET_MY_SECURITY_EVENTS = gql`
  query GetMySecurityEvents($limit: Int) {
    securityAuditLogs(limit: $limit) {
      id
      event
      ipAddress
      userAgent
      details
      createdAt
    }
  }
`;

export const GET_AI_IMAGE_STATUS = gql`
  query GetAIImageStatus {
    aiImageGenerationStatus {
      available
      message
    }
  }
`;

export const GENERATE_AI_IMAGE_VARIANTS = gql`
  mutation GenerateAIImageVariants($prompt: String!) {
    generateAIImageVariants(prompt: $prompt) {
      success
      images
      error
      generationTime
    }
  }
`;

export const GET_TASK = gql`
  query GetTask($id: ID!) {
    task(id: $id) {
      id
      feature
      status
      progress
      metadata
    }
  }
`;

export const PROCESS_VOICE_TASK = gql`
  mutation ProcessVoiceTask($input: ProcessVoiceTaskInput!) {
    processVoiceTask(input: $input) {
      success
      result
      error
    }
  }
`;

export const PROFILE_DETAILS = gql`
  query ProfileDetails {
    me {
      id
      totalChats
      totalMessages
      totalVoiceJobs
      totalDocuments
      preferences {
        tone
        detail
        techDepth
        responseFormat
        role
        domain
        goals
        language
      }
    }
  }
`;

export const UPDATE_PREFERENCES = gql`
  mutation UpdatePreferences($preferences: PreferencesInput!) {
    updatePreferences(preferences: $preferences) {
      id
      preferences {
        tone
        detail
        techDepth
        responseFormat
        role
        domain
        goals
        language
      }
    }
  }
`;

// ===== Face ID =====

// Whether this account has a face or a voice set up for sign-in.
export const BIOMETRIC_STATUS = gql`
  query BiometricStatus {
    me {
      id
      hasFaceRegistered
      hasVoiceRegistered
    }
  }
`;

export const REGISTER_USER_FACE = gql`
  mutation RegisterUserFace($image: Upload!) {
    registerUserFace(image: $image) {
      success
      message
    }
  }
`;

export const REMOVE_FACE = gql`
  mutation RemoveFace {
    removeFace {
      success
      message
    }
  }
`;

// ===== Voice ID and voice cloning =====

// A six-digit code to read aloud; the server keeps it for 60 seconds.
export const GET_VOICE_LOGIN_CHALLENGE = gql`
  query GetVoiceLoginChallenge($email: String!) {
    getVoiceLoginChallenge(email: $email)
  }
`;

export const LOGIN_WITH_VOICE = gql`
  mutation LoginWithVoice($email: String!, $challengeCode: String!, $audio: Upload!) {
    loginWithVoice(email: $email, challengeCode: $challengeCode, audio: $audio) {
      user {
        id
        email
        name
        role
        avatarUrl
        lastLoginAt
        isActive
        hasFaceRegistered
        createdAt
        updatedAt
      }
      token
    }
  }
`;

export const REGISTER_VOICE = gql`
  mutation RegisterVoice($referenceAudio: Upload!) {
    registerVoice(referenceAudio: $referenceAudio) {
      success
      message
      error
    }
  }
`;

export const REMOVE_VOICE = gql`
  mutation RemoveVoice {
    removeVoice {
      success
      message
    }
  }
`;

export const CLONE_VOICE = gql`
  mutation CloneVoice($text: String!, $referenceAudio: Upload) {
    cloneVoice(text: $text, referenceAudio: $referenceAudio) {
      success
      jobId
      status
      error
    }
  }
`;

export const GET_VOICE_JOB_STATUS = gql`
  query GetVoiceJobStatus($jobId: String!) {
    getVoiceJobStatus(jobId: $jobId) {
      status
      success
      audioUrl
      error
      message
    }
  }
`;

// A voice clone task, to pick up its job again from the AI tasks list.
export const GET_VOICE_CLONE_TASK = gql`
  query GetVoiceCloneTask($id: ID!) {
    task(id: $id) {
      id
      feature
      status
      metadata
      resultReference
    }
  }
`;

// ===== Chat knowledge documents =====

export const GET_KNOWLEDGE_DOCUMENTS = gql`
  query GetKnowledgeDocuments {
    me {
      id
      documents {
        id
        filename
        status
        updatedAt
      }
    }
  }
`;

export const UPLOAD_DOCUMENT = gql`
  mutation UploadDocument($file: Upload!) {
    uploadDocument(file: $file) {
      success
      message
      documentId
    }
  }
`;

// ===== Face Playground =====

export const ANALYZE_FACE = gql`
  mutation AnalyzeFace($image: Upload!) {
    analyzeFaceAttribute(image: $image) {
      success
      error
      data {
        age
        gender
        emotion
        emotion_score
      }
    }
  }
`;

export const COMPARE_FACES = gql`
  mutation CompareFaces($image1: Upload!, $image2: Upload!) {
    compareFaces(image1: $image1, image2: $image2) {
      success
      error
      data {
        verified
        distance
        similarity_score
        threshold
        confidence
      }
    }
  }
`;

export const FIND_FACE_IN_CROWD = gql`
  mutation FindFaceInCrowd($target: Upload!, $crowd: Upload!) {
    findFaceInCrowd(target: $target, crowd: $crowd) {
      success
      matches
      processed_image
      error
    }
  }
`;

export const GET_WORKSPACES_WITH_FACES = gql`
  query GetWorkspacesWithFaces {
    myWorkspaces {
      id
      name
      isDefault
      faceCount
      faces {
        id
        name
        imageUrl
        createdAt
      }
    }
  }
`;

export const CREATE_WORKSPACE = gql`
  mutation CreateWorkspace($name: String!) {
    createWorkspace(name: $name) {
      id
      name
    }
  }
`;

export const ADD_WORKSPACE_CHARACTER = gql`
  mutation AddWorkspaceCharacter($image: Upload!, $workspaceId: ID!, $name: String!) {
    addWorkspaceCharacter(image: $image, workspaceId: $workspaceId, name: $name) {
      success
      message
    }
  }
`;

export const VERIFY_IN_WORKSPACE = gql`
  mutation VerifyInWorkspace($image: Upload!, $workspaceId: String!) {
    verifyFaceInWorkspace(image: $image, workspaceId: $workspaceId) {
      success
      message
      user {
        name
      }
    }
  }
`;

// Push notifications on this phone, through Expo's push service.
export const REGISTER_MOBILE_PUSH_TOKEN = gql`
  mutation RegisterMobilePushToken($input: RegisterMobilePushTokenInput!) {
    registerMobilePushToken(input: $input) {
      id
      platform
      deviceLabel
      isActive
    }
  }
`;

export const UNREGISTER_MOBILE_PUSH_TOKEN = gql`
  mutation UnregisterMobilePushToken($token: String!) {
    unregisterMobilePushToken(token: $token)
  }
`;

export const TRACK_PUSH_ENGAGEMENT = gql`
  mutation TrackPushEngagement($taskId: ID!, $eventType: PushEngagementEventType!) {
    trackPushEngagement(taskId: $taskId, eventType: $eventType)
  }
`;
