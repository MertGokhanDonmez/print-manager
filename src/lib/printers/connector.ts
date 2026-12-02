// Sonraki faz: Bambu Lab LAN modu (MQTT) bağlantısı için ortak arayüz.
// Şu an kullanılmıyor. Biten baskılar PrintJob'a source = "MQTT" ve externalTaskId ile yazılacak.

export type PrinterState = "IDLE" | "PRINTING" | "PAUSED" | "FINISHED" | "FAILED" | "OFFLINE";

export interface PrinterStatus {
  state: PrinterState;
  progressPct?: number;
  remainingSec?: number;
  taskId?: string;
  jobName?: string;
}

export interface FinishedJobEvent {
  taskId: string;
  name: string;
  startedAt: Date;
  durationSec: number;
  success: boolean;
}

export interface PrinterConnector {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  /** Dinlemeyi bırakmak için dönen fonksiyon çağrılır. */
  onStatus(cb: (status: PrinterStatus) => void): () => void;
  onJobFinished(cb: (event: FinishedJobEvent) => void): () => void;
}
