export type PetMood = "idle" | "loading" | "happy" | "error";

export interface PetState {
  mood: PetMood;
  message: string;
}

export function getBackendStatusMood(
  liveOk: boolean,
  readyOk: boolean
): PetState {
  if (!liveOk) {
    return {
      mood: "error",
      message: "无法连接到后端服务，咕咕需要后端才能工作哦。",
    };
  }
  if (!readyOk) {
    return {
      mood: "error",
      message: "后端服务已启动，但数据目录还没准备好。咕咕正在尝试创建...",
    };
  }
  return {
    mood: "happy",
    message: "咕咕已就绪，后端服务和数据目录一切正常！",
  };
}
