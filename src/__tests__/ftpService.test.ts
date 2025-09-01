
// src/__tests__/ftpService.test.ts
import { FTPService } from '../services/ftpService';
import { FTPConnectionConfig } from '../types/ftp.types';

describe('FTPService', () => {
  let ftpService: FTPService;
  const testConfig: FTPConnectionConfig = {
    host: 'test.example.com',
    port: 21,
    username: 'testuser',
    password: 'testpass'
  };

  beforeEach(() => {
    ftpService = new FTPService();
  });

  afterEach(async () => {
    if (ftpService.isConnected()) {
      await ftpService.disconnect();
    }
  });

  describe('Connection Management', () => {
    it('should create FTP service instance', () => {
      expect(ftpService).toBeInstanceOf(FTPService);
      expect(ftpService.isConnected()).toBe(false);
    });

    it('should throw error when not connected', async () => {
      await expect(ftpService.listFiles()).rejects.toThrow('Not connected to FTP server');
    });

    it('should return connection info after connecting', async () => {
      // Mock connection for testing
      jest.spyOn(ftpService as any, 'connect').mockResolvedValue(true);
      
      await ftpService.connect(testConfig);
      const connectionInfo = ftpService.getConnectionInfo();
      
      expect(connectionInfo).toEqual(testConfig);
    });
  });

  describe('File Operations', () => {
    beforeEach(() => {
      // Mock the client connection for testing
      jest.spyOn(ftpService as any, 'ensureConnected').mockImplementation(() => {});
    });

    it('should validate search options', async () => {
      const mockListFiles = jest.spyOn(ftpService, 'listFiles').mockResolvedValue([
        {
          name: 'test.txt',
          size: 100,
          type: 'file',
          path: '/test.txt'
        }
      ]);

      const results = await ftpService.searchFiles('/', 'test', {
        recursive: false,
        fileType: 'file',
        caseSensitive: true
      });

      expect(mockListFiles).toHaveBeenCalledWith('/');
      expect(results).toHaveLength(0); // Should be empty due to case sensitivity
    });
  });
});