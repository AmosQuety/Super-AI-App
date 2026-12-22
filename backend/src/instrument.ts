// Starts Sentry. This must stay the first import in src/index.ts: Sentry instruments Express,
// HTTP and the database client only if it starts before those modules load.
// The old setup defined initSentry() but nothing called it, so Sentry never received anything.
import * as dotenv from "dotenv";
dotenv.config();

import * as Sentry from "@sentry/node";
import { sentryOptions } from "./utils/sentry";

const options = sentryOptions(process.env);

if (options) {
  const integrations: NonNullable<typeof options.integrations> = [];
  try {
    // Profiling uses a native module; if it cannot load on this machine, errors and traces still work.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { nodeProfilingIntegration } = require("@sentry/profiling-node");
    integrations.push(nodeProfilingIntegration());
  } catch (error) {
    process.stdout.write(
      JSON.stringify({ level: "warn", message: "Sentry profiling is off", error: String(error) }) + "\n"
    );
  }
  Sentry.init({ ...options, integrations });
}

export const sentryEnabled = Boolean(options);
