import { createApi } from "@reduxjs/toolkit/query/react";

import { baseQueryWithReauth } from "@/api/baseQuery";

export const coreEmptyApi = createApi({
  reducerPath: "coreApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: [],
  endpoints: () => ({}),
});
