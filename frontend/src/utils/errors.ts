interface ApiErrorPayload {
  data?: unknown;
  message?: string;
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    const record = err as ApiErrorPayload;
    if (typeof record.data === "string" && record.data.trim()) {
      return record.data;
    }
    if (typeof record.data === "object" && record.data !== null) {
      const dataObj = record.data as Record<string, unknown>;
      if (typeof dataObj.detail === "string") {
        return dataObj.detail;
      }
      const firstKey = Object.keys(dataObj)[0];
      if (firstKey) {
        const val = dataObj[firstKey];
        if (Array.isArray(val) && typeof val[0] === "string") {
          return `${firstKey}: ${val[0]}`;
        }
        if (typeof val === "string") {
          return `${firstKey}: ${val}`;
        }
      }
    }
    if (typeof record.message === "string" && record.message.trim()) {
      return record.message;
    }
  }
  return fallback;
}
