import type { ConfigFile } from "@rtk-query/codegen-openapi";

const contracts = "../contracts/openapi";

const config: ConfigFile = {
    schemaFile: `${contracts}/core.json`,
    apiFile: "./src/api/coreEmptyApi.ts",
    apiImport: "coreEmptyApi",
    hooks: { queries: true, lazyQueries: true, mutations: true },
    tag: true,
    outputFiles: {
        "./src/api/generated/identityApi.ts": {
            schemaFile: `${contracts}/identity.json`,
            apiFile: "./src/api/identityEmptyApi.ts",
            apiImport: "identityEmptyApi",
            exportName: "identityApi",
            filterEndpoints: (name) => !/^(refresh|logout)Endpoint/.test(name),
        },
        "./src/api/generated/coreApi.ts": {
            schemaFile: `${contracts}/core.json`,
            apiFile: "./src/api/coreEmptyApi.ts",
            apiImport: "coreEmptyApi",
            exportName: "coreApi",
        },
        "./src/api/generated/notificationApi.ts": {
            schemaFile: `${contracts}/notification.json`,
            apiFile: "./src/api/notificationEmptyApi.ts",
            apiImport: "notificationEmptyApi",
            exportName: "notificationApi",
        },
    },
};

export default config;
