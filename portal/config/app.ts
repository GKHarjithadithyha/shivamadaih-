export const APP_CONFIG = {
  apiVersion: "v1",
  apiBasePath: "/api/v1",
  pagination: {
    defaultPage: 1,
    defaultLimit: 20,
    maxLimit: 100,
  },
} as const;
