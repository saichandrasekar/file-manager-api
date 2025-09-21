// services/ftpService.ts
import Client from 'ssh2-sftp-client';
import * as path from 'path';
import * as fs from 'fs';
import { promisify } from 'util';
import logger from '../utils/logger';
import {
  FTPConnectionConfig,
  FileInfo,
  SearchOptions,
  UploadResult,
  DownloadResult,
  DeleteResult,
  MoveResult,
  BulkUploadOperation,
  BulkUploadResult,
  BulkDeleteResult,
  BulkMoveOperation,
  BulkMoveResult,
} from '../types/ftp.types';


const stat = promisify(fs.stat);

const mkdir = promisify(fs.mkdir);
const exists = promisify(fs.exists);

export class FTPService {
  private client: Client | null = null;
  private connectionInfo: FTPConnectionConfig | null = null;

  async connect(): Promise<boolean> {
    try {
      this.client = new Client();

      const config = {
        host: process.env.host || '192.168.0.126',
        port: Number(process.env.port ? process.env.port : 22),
        username: process.env.username || 'sftpadmin',
        password: process.env.password || 'beetel@123',

        // secureOptions: process.env.secureOptions
        // privateKey: process.env.privateKey,
        // passphrase: process.env.passphrase,
        readyTimeout: 20000, // 20 seconds timeout
        // algorithms: {
        //   kex: ['diffie-hellman-group14-sha256'],
        //   cipher: ['aes128-ctr', 'aes192-ctr', 'aes256-ctr'],
        //   serverHostKey: ['ssh-rsa', 'ssh-ed25519'],
        //   hmac: ['hmac-sha2-256', 'hmac-sha2-512']
        // }
      }
      logger.debug(`SFTP Config ${JSON.stringify(config)}`);

      await this.client.connect(config);

      // this.connectionInfo = config;
      logger.info(`Connected to FTP server ${process.env.host}:${process.env.port || 22}`);
      return true;
    } catch (error) {
      logger.error('FTP connection failed:', error);
      throw new Error(`FTP connection failed: ${(error as Error).message}`);
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      this.client.end();
      this.client = null;
      this.connectionInfo = null;
      logger.info('Disconnected from FTP server');
    }
  }

  private ensureConnected(): void {
    if (!this.client) {
      throw new Error('Not connected to FTP server');
    }
  }

  async listFiles(remotePath: string = '/'): Promise<FileInfo[]> {
    try {
      this.ensureConnected();

      const fileList = await this.client!.list(remotePath);

      return fileList.map(file => ({
        name: file.name,
        size: file.size,
        type: file.type === '-' ? 'file' : 'directory',
        modifiedAt: new Date(file.modifyTime),
        permissions: file.rights,
        path: path.posix.join(remotePath, file.name)
      }));
    } catch (error) {
      logger.error('List files error:', error);
      throw new Error(`Failed to list files: ${(error as Error).message}`);
    }
  }

  async searchFiles(
    searchPath: string = '/',
    pattern: string,
    options: SearchOptions = {}
  ): Promise<FileInfo[]> {
    try {
      const { recursive = true, fileType = 'all', caseSensitive = false } = options;
      let results: FileInfo[] = [];

      const searchInDirectory = async (dirPath: string): Promise<void> => {
        const files = await this.listFiles(dirPath);

        for (const file of files) {
          // Check if file matches pattern
          const fileName = caseSensitive ? file.name : file.name.toLowerCase();
          const searchPattern = caseSensitive ? pattern : pattern.toLowerCase();

          if (fileName.includes(searchPattern)) {
            if (fileType === 'all' ||
              (fileType === 'file' && file.type === 'file') ||
              (fileType === 'directory' && file.type === 'directory')) {
              results.push(file);
            }
          }

          // Recursive search in subdirectories
          if (recursive && file.type === 'directory') {
            try {
              await searchInDirectory(file.path);
            } catch (error) {
              logger.warn(`Skipping directory ${file.path}: ${(error as Error).message}`);
            }
          }
        }
      };

      await searchInDirectory(searchPath);

      return results;
      
    } catch (error) {
      logger.error('Search files error:', error);
      throw new Error(`Failed to search files: ${(error as Error).message}`);
    }
  }

  async downloadFile(remotePath: string, localPath: string): Promise<DownloadResult> {
    try {
      this.ensureConnected();

      // Ensure local directory exists
      const localDir = path.dirname(localPath);
      if (!(await exists(localDir))) {
        await mkdir(localDir, { recursive: true });
      }

      await this.client!.get(remotePath, localPath);

      const stats = await stat(localPath);

      logger.info(`Downloaded file ${remotePath} to ${localPath}`);

      return {
        remotePath,
        localPath,
        size: stats.size,
        downloadedAt: new Date()
      };
    } catch (error) {
      logger.error('Download file error:', error);
      throw new Error(`Failed to download file: ${(error as Error).message}`);
    }
  }

  async createDirectory(remotePath: string, recursive: boolean = false): Promise<UploadResult>{
    try{
      this.ensureConnected();

      // Ensure remote directory exists
      const remoteDir = path.posix.dirname(remotePath);
      if (remoteDir !== '/') {
        await this.ensureRemoteDir(remoteDir);
      }

      await this.client!.mkdir(remotePath, recursive);

      return {
        localPath:'',
        remotePath,
        size: 0,
        uploadedAt: new Date()
      };
    }catch(error){
      logger.error('Upload file error:', error);
      throw new Error(`Failed to upload file: ${(error as Error).message}`);
    }
  }
  async uploadFile(localPath: string, remotePath: string): Promise<UploadResult> {
    try {
      this.ensureConnected();

      if (!(await exists(localPath))) {
        throw new Error(`Local file ${localPath} does not exist`);
      }

      console.log(`here ${localPath} ${remotePath}`)

      // Ensure remote directory exists
      const remoteDir = path.posix.dirname(remotePath);
      if (remoteDir !== '/') {
        await this.ensureRemoteDir(remoteDir);
      }

      await this.client!.put(localPath, remotePath);
      const stats = await stat(localPath);
      logger.info(`Uploaded file ${localPath} to ${remotePath}`);

      return {
        localPath,
        remotePath,
        size: stats?.size,
        uploadedAt: new Date()
      };
    } catch (error) {
      logger.error('Upload file error:', error);
      throw new Error(`Failed to upload file: ${(error as Error).message}`);
    }
  }

  async deleteFile(remotePath: string): Promise<DeleteResult> {
    try {
      this.ensureConnected();

      await this.client!.delete(remotePath);
      logger.info(`Deleted file ${remotePath}`);

      return {
        remotePath,
        deleted: true,
        deletedAt: new Date()
      };
    } catch (error) {
      logger.error('Delete file error:', error);
      throw new Error(`Failed to delete file: ${(error as Error).message}`);
    }
  }

  async deleteDirectory(remotePath: string, recursive: boolean = false): Promise<DeleteResult> {
    try {
      this.ensureConnected();

      logger.debug(`remotepath ${remotePath}`);

      if (recursive) {
        await this.client!.rmdir(remotePath);
      } else {
        await this.client!.rmdir(remotePath);
      }

      logger.info(`Deleted directory ${remotePath}`);
      return {
        remotePath,
        deleted: true,
        deletedAt: new Date()
      };
    } catch (error) {
      logger.error('Delete directory error:', error);
      throw new Error(`Failed to delete directory: ${(error as Error).message}`);
    }
  }

  async moveFile(fromPath: string, toPath: string): Promise<MoveResult> {
    try {
      this.ensureConnected();

      // Ensure destination directory exists
      const toDir = path.posix.dirname(toPath);
      if (toDir !== '/') {
        await this.ensureRemoteDir(toDir);
      }

      await this.client!.rename(fromPath, toPath);
      logger.info(`Moved file from ${fromPath} to ${toPath}`);

      return {
        fromPath,
        toPath,
        moved: true,
        movedAt: new Date()
      };
    } catch (error) {
      logger.error('Move file error:', error);
      throw new Error(`Failed to move file: ${(error as Error).message}`);
    }
  }

  private async ensureRemoteDir(remotePath: string): Promise<void> {
    try {
      const parts = remotePath.split('/').filter(part => part);
      let currentPath = '/';

      for (const part of parts) {
        currentPath = path.posix.join(currentPath, part);
        try {
          const status = await this.client!.exists(currentPath);
          logger.debug(`Status RemoteDir ${status}`);
        } catch (error) {
          // Directory might already exist
          logger.warn(`Directory ${currentPath} might already exist`);
        }
      }
    } catch (error) {
      logger.error('Ensure remote directory error:', error);
      throw new Error(`Failed to create remote directory: ${(error as Error).message}`);
    }
  }

  async bulkUpload(files: BulkUploadOperation[]): Promise<BulkUploadResult[]> {
    const results: BulkUploadResult[] = [];

    for (const file of files) {
      try {
        const result = await this.uploadFile(file.localPath, file.remotePath);
        results.push({
          ...result,
          success: true,
          operation: file
        });
      } catch (error) {
        results.push({
          localPath: file.localPath,
          remotePath: file.remotePath,
          success: false,
          error: (error as Error).message,
          operation: file,
          size: 0,
          uploadedAt: new Date()
        });
      }
    }

    return results;
  }

  async bulkDelete(paths: string[]): Promise<BulkDeleteResult[]> {
    const results: BulkDeleteResult[] = [];

    for (const remotePath of paths) {
      try {
        const result = await this.deleteFile(remotePath);
        results.push({
          ...result,
          success: true
        });
      } catch (error) {
        results.push({
          remotePath,
          success: false,
          error: (error as Error).message,
          deleted: false,
          deletedAt: new Date()
        });
      }
    }

    return results;
  }

  async bulkMove(operations: BulkMoveOperation[]): Promise<BulkMoveResult[]> {
    const results: BulkMoveResult[] = [];

    for (const operation of operations) {
      try {
        const result = await this.moveFile(operation.fromPath, operation.toPath);
        results.push({
          ...result,
          success: true,
          operation
        });
      } catch (error) {
        results.push({
          fromPath: operation.fromPath,
          toPath: operation.toPath,
          success: false,
          error: (error as Error).message,
          moved: false,
          movedAt: new Date(),
          operation
        });
      }
    }

    return results;
  }

  getConnectionInfo(): FTPConnectionConfig | null {
    return this.connectionInfo;
  }

  isConnected(): boolean {
    return this.client !== null;
  }
}

export default FTPService;