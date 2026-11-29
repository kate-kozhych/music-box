import { createApi } from "@reduxjs/toolkit/query/react";

import { baseQueryWithReauth } from "@/api/baseQuery";

export const identityEmptyApi = createApi({
  reducerPath: "identityApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [],
  endpoints: () => ({}),
});
