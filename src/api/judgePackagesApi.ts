import { request } from "./client";

export type JudgePackages = {
  pythonVersion: string;
  packages: { name: string; version: string }[];
};

export async function fetchJudgePackages(signal: AbortSignal) {
  const environment = await request<JudgePackages>("/judge-packages", { signal });
  if (typeof environment?.pythonVersion !== "string" || !Array.isArray(environment.packages)) {
    throw new Error("채점 환경 정보를 불러오지 못했어요.");
  }
  return environment;
}
