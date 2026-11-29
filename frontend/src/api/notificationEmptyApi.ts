import { createApi } from "@reduxjs/toolkit/query/react";

import { baseQueryWithReauth } from "@/api/baseQuery";

export const notificationEmptyApi = createApi({
  reducerPath: "notificationApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [],
  endpoints: () => ({}),
});
