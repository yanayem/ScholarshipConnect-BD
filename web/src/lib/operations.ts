import { auth } from "./firebase";
const root =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://scholarshipconnectbd.onrender.com/api";
export async function request(path: string, init: RequestInit = {}) {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw Error("Sign in again to continue.");
  const res = await fetch(root + "/" + path, {
    ...init,
    cache: "no-store",
    headers: { Authorization: "Bearer " + token, ...init.headers },
  });
  if (!res.ok) {
    const problem = await res.json().catch(() => ({}));
    throw Error(
      problem.error || problem.detail || "Request failed (" + res.status + ")",
    );
  }
  return res;
}
export async function post(path: string, payload: unknown) {
  return (
    await request(path, {
      method: "POST",
      ...(payload instanceof FormData
        ? { body: payload }
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }),
    })
  ).json();
}
export type Citation = {
  id: number;
  title: string;
  excerpt: string;
  section: string;
  retrieval?: "keyword" | "semantic" | "hybrid";
  index: number;
};
