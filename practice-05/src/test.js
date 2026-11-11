import { createApiClient } from "./api-client.js";
import { createTaskApi }     from "./task-api.js";

const client = createApiClient({
  baseUrl: "http://127.0.0.1:5505/api",
  timeoutMs: 2000,
});
const api = createTaskApi(client);

// Проверочный вызов
try {
  await api.getTaskById(999);
} catch (error) {
  console.log("kind:", error.kind);     // http
  console.log("status:", error.status); // 404
  console.log("code:", error.code);     // TASK_NOT_FOUND
}