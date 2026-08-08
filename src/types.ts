export type PageDirection = 'forward' | 'backward';

export interface LogLine {
  text: string;
  startByte: number;
  continuedBefore: boolean;
  continuedAfter: boolean;
}

export interface LogPage {
  lines: LogLine[];
  startByte: number;
  endByte: number;
  fileSize: number;
  previousCursor: number | null;
  nextCursor: number | null;
}

export interface ViewerConfig {
  compactPaths: boolean;
  pathTailSegments: number;
}

export interface ReadyMessage {
  type: 'ready';
}

export interface RequestPageMessage {
  type: 'requestPage';
  requestId: number;
  cursor: number;
  direction: PageDirection;
}

export interface SetTailMessage {
  type: 'setTail';
  enabled: boolean;
}

export interface OpenPathMessage {
  type: 'openPath';
  path: string;
  line?: number;
  column?: number;
}

export type WebviewMessage =
  ReadyMessage | RequestPageMessage | SetTailMessage | OpenPathMessage;

export interface PageMessage {
  type: 'page';
  requestId: number;
  page: LogPage;
  config: ViewerConfig;
}

export interface FileChangedMessage {
  type: 'fileChanged';
  fileSize: number;
}

export interface ErrorMessage {
  type: 'error';
  requestId?: number;
  message: string;
}

export type HostMessage = PageMessage | FileChangedMessage | ErrorMessage;
