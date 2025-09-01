// types/ftp.types.ts
import { UnixPermissions } from 'basic-ftp';
import { Request } from 'express';

export interface FTPConnectionConfig {
  host: string;
  port?: number;
  username: string;
  password: string;
  secure?: boolean;
  secureOptions?: any;
}

export interface FileInfo {
  name: string;
  size: number;
  type: 'file' | 'directory';
  modifiedAt?: Date | null | undefined;
  permissions?: {
            user: string;
            group: string;
            other: string;
        };
  path: string;
}

export interface SearchOptions {
  recursive?: boolean;
  fileType?: 'all' | 'file' | 'directory';
  caseSensitive?: boolean;
}

export interface UploadResult {
  localPath: string;
  remotePath: string;
  size: number;
  uploadedAt: Date;
}

export interface DownloadResult {
  remotePath: string;
  localPath: string;
  size: number;
  downloadedAt: Date;
}

export interface DeleteResult {
  remotePath: string;
  deleted: boolean;
  deletedAt: Date;
}

export interface MoveResult {
  fromPath: string;
  toPath: string;
  moved: boolean;
  movedAt: Date;
}

export interface BulkUploadOperation {
  localPath: string;
  remotePath: string;
  metadata?: Record<string, any>;
}

export interface BulkUploadResult extends UploadResult {
  success: boolean;
  error?: string;
  operation: BulkUploadOperation;
}

export interface BulkDeleteResult extends DeleteResult {
  success: boolean;
  error?: string;
}

export interface BulkMoveOperation {
  fromPath: string;
  toPath: string;
  metadata?: Record<string, any>;
}

export interface BulkMoveResult extends MoveResult {
  success: boolean;
  error?: string;
  operation: BulkMoveOperation;
}

export interface APIResponse<T = any> {
  message?: string | undefined;
  data?: T | undefined;
  error?: string | undefined;
  timestamp: string;
  path?: string | undefined;
}

export interface ListFilesResponse extends APIResponse {
  path: string;
  files: FileInfo[];
  count: number;
}

export interface SearchFilesResponse extends APIResponse {
  pattern: string;
  searchPath: string;
  results: FileInfo[];
  count: number;
}

export interface BulkOperationSummary {
  successful: number;
  failed: number;
  total: number;
}

export interface BulkOperationResponse<T> extends APIResponse {
  results: T[];
  summary: BulkOperationSummary;
}

// Extended Request interface with FTP headers
export interface FTPRequest extends Request {
  ftpConfig?: FTPConnectionConfig;
}

// Validation schemas
export interface FTPConnectionValidation {
  host: string;
  port?: number;
  username: string;
  password: string;
}

export interface PathValidation {
  path?: string;
  fromPath?: string;
  toPath?: string;
}

export interface BulkDeleteValidation {
  paths: string[];
}

export interface BulkMoveValidation {
  operations: BulkMoveOperation[];
}

// Error types
export interface FTPError extends Error {
  code?: string;
  ftpCode?: number;
}

export interface ValidationError extends Error {
  details: string;
  field?: string;
}

// File upload types
export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  destination: string;
  filename: string;
  path: string;
  size: number;
  buffer: Buffer;
}

export interface MultipleUploadRequest {//extends FTPRequest {
  files?: UploadedFile[];
  file?: UploadedFile;
}


// Types and Interfaces
export interface FTPCredentials {
  host: string;
  port?: number;
  username: string;
  password: string;
  secure?: boolean;
}

export interface FTPFile {
  name: string;
  size: number;
  type: 'file' | 'directory';
  modifiedAt?: Date | null | undefined;
  path: string;
}

// export interface APIResponse<T = any> {
//   success: boolean;
//   message: string;
//   data?: T;
//   error?: string;
//   timestamp: string;
// }

// interface FTPRequest extends Request {
//   ftpCredentials?: FTPCredentials;
// }

// interface UploadedFile extends Express.Multer.File {
//   buffer: Buffer;
// }