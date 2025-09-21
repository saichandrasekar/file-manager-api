// routes/ftpRoutes.ts
import { Router, Request, Response, NextFunction } from 'express';
import multer, { FileFilterCallback, Multer } from 'multer';
import * as path from 'path';
import * as fs from 'fs';
// import * as fs from 'fs/promises';

import { body, query, validationResult } from 'express-validator';
// import rateLimit from 'express-rate-limit';
import { APIResponse, FTPConnectionConfig, FTPFile, FTPRequest, UploadedFile, FileInfo } from '@/types/ftp.types';
import FTPService from '../services/ftpService';
import { promisify } from 'util';
import logger from '../utils/logger';

// Utility Functions
const createResponse = <T>(
    message: string,
    data?: T,
    error?: string
): APIResponse<T> => ({
    message: message,
    data: data,
    error: error,
    timestamp: new Date().toISOString(),
    path: ''
});

const getFTPCredentials = (req: Request): FTPConnectionConfig => {
    const { host, port, username, password, secure } = req.headers as Record<string, string>;

    if (!host || !username || !password) {
        throw new Error('Missing FTP credentials in headers: host, username, password required');
    }

    return {
        host,
        port: port ? parseInt(port, 10) : 21,
        username,
        password,
        secure: secure === 'true'
    };
};

const connectToFTP = async (): Promise<FTPService> => {
    const ftpService = new FTPService();
    await ftpService.connect();
    return ftpService;
};

// Multer configuration for file uploads
// const storage = multer.memoryStorage();

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        logger.info(`${req} ${file}`)
        const uploadDir = './uploads';
        if (!(await exists(uploadDir))) {
            await mkdir(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        logger.info(`${req}`);
        // const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const uniqueSuffix = Date.now();
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

const upload: Multer = multer({
    storage: storage,
    limits: {
        fileSize: 100 * 1024 * 1024, // 100MB limit
        files: 10 // Maximum 10 files
    },
    fileFilter: (
        req: Request,
        file: Express.Multer.File,
        cb: FileFilterCallback
    ): void => {
        // Add file type validation if needed
        // For now, allow all file types
        logger.info(`${req} ${file}`)
        cb(null, true);
    }
});


// Rate limiting
// const ftpRateLimit = rateLimit({
//     windowMs: 15 * 60 * 1000, // 15 minutes
//     max: 50, // Limit each IP to 50 FTP requests per windowMs
//     message: 'Too many FTP requests from this IP, please try again later.',
//     standardHeaders: true,
//     legacyHeaders: false
// });

// Validation middleware
const validateFTPHeaders = (req: Request, res: Response, next: NextFunction): void => {
    try {
        getFTPCredentials(req);
        next();
    } catch (error) {
        res.status(400).json(
            createResponse('Invalid FTP credentials', undefined, (error as Error).message)
        );
    }
};

const validateErrors = (req: Request, res: Response, next: NextFunction): void => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json(
            createResponse('Validation failed', undefined, JSON.stringify(errors))
        );
        return;
    }
    next();
};

// Router setup
const router = Router();

// const unlink = promisify(fs.unlink);
const exists = promisify(fs.exists);
const mkdir = promisify(fs.mkdir);

// Apply rate limiting to all FTP routes
// router.use(ftpRateLimit);

// Apply FTP credentials validation to all routes
// router.use(validateFTPHeaders);

/**
 * @route   GET /api/ftp/connect
 * @desc    Test FTP connection
 * @access  Public
 * @headers host, username, password, port?, secure?
 */
router.get('/connect', async (req: FTPRequest, res: Response): Promise<void> => {
    logger.info(`Connecting to FTP Server`);
    let ftpService: FTPService | null = null;

    try {
        ftpService = await connectToFTP();

        res.json(createResponse(
            'FTP connection successful',
            {
                
            }
        ));
    } catch (error) {
        logger.error(`Error connecting to FTP server ${JSON.stringify(error)}`);
        res.status(500).json(
            createResponse('FTP connection failed', undefined, (error as Error).message)
        );
    } finally {
        if (ftpService) {
            ftpService.disconnect();
        }
    }
});

/**
 * @route   GET /api/ftp/list
 * @desc    List files and directories
 * @access  Public
 * @query   path? (default: "/")
 * @headers host, username, password, port?, secure?
 */
router.get('/list',
    [query('path').optional().isString().trim()],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try {
            
            const remotePath = (req.query.path as string) || '/';

            ftpService = await connectToFTP();
            const fileList = await ftpService.listFiles(remotePath);

            logger.debug(`Fetched file list ${fileList?.length}`);
            

            // const files: FTPFile[] = fileList.map(file => ({
            //     name: file.name,
            //     size: file.size,
            //     // type: file.type === ftp.FileType.File ? 'file' : 'directory',
            //     type: 'file',
            //     modifiedAt: file.modifiedAt,
            //     path: path.posix.join(remotePath, file.name)
            // }));

            res.json(createResponse(
                `Listed ${fileList.length} items from ${remotePath}`,
                {
                    path: remotePath,
                    fileList,
                    count: fileList.length
                }
            ));
        } catch (error) {
            res.status(500).json(
                createResponse('Failed to list files', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

/**
 * @route   GET /api/ftp/download
 * @desc    Download a file from FTP server
 * @access  Public
 * @query   path (required)
 * @headers host, username, password, port?, secure?
 */
router.get('/download',
    [query('path').notEmpty().withMessage('File path is required')],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;
        try {
            const remotePath = req.query.path as string;
            console.log(`remotePath for download ${remotePath}`)
            ftpService = await connectToFTP();

            // Create a temporary file path
            const tempDir = path.join(__dirname, '../uploads');
            fs.mkdirSync(tempDir, { recursive: true });

            const filename = path.basename(remotePath);
            const tempFilePath = path.join(tempDir, `${Date.now()}-${filename}`);

            // Download file to temp location
            await ftpService.downloadFile(remotePath, tempFilePath);

            // Send file as download
            res.download(tempFilePath, filename, async (err) => {
                if (err) {
                    console.error('Download error:', err);
                }
                // Clean up temp file
                try {
                    fs.unlinkSync(tempFilePath);
                } catch (unlinkError) {
                    console.error('Failed to delete temp file:', unlinkError);
                }
            });

        } catch (error) {
            res.status(500).json(
                createResponse('Failed to download file', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

/**
 * @route   POST /api/ftp/upload
 * @desc    Upload a single file to FTP server
 * @access  Public
 * @body    path (required) - Remote path where file should be uploaded
 * @file    file (required) - File to upload
 * @headers host, username, password, port?, secure?
 */
router.post('/upload',
    upload.single('file'),
    [body('path').notEmpty().withMessage('Remote path is required')],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try {
            
            const remotePath = req.body.path as string;
            const uploadedFile = req.file as UploadedFile;

            if (!uploadedFile) {
                res.status(400).json(
                    createResponse('No file provided')
                );
                return;
            }

            ftpService = await connectToFTP();

            // Create a temporary file from buffer
            const tempDir = path.join(__dirname, '../uploads');
            fs.mkdirSync(tempDir, { recursive: true });

            const tempFilePath = path.join(tempDir, `${Date.now()}-${uploadedFile.originalname}`);
            fs.writeFileSync(tempFilePath, uploadedFile.buffer);

            // Ensure remote directory exists
            // const remoteDir = path.posix.dirname(remotePath);
            // TODO: Check Dir exists
            // if (remoteDir !== '/') {
            //     await ftpService.(remoteDir);
            // }

            // Upload file
            await ftpService.uploadFile(tempFilePath, remotePath);

            // Clean up temp file
            fs.unlinkSync(tempFilePath);

            res.json(createResponse(
                'File uploaded successfully',
                {
                    originalName: uploadedFile.originalname,
                    remotePath,
                    size: uploadedFile.size,
                    mimeType: uploadedFile.mimetype
                }
            ));

        } catch (error) {
            res.status(500).json(
                createResponse('Failed to upload file', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

/**
 * @route   POST /api/ftp/upload/bulk
 * @desc    Upload multiple files to FTP server
 * @access  Public
 * @body    basePath? (default: "/") - Base remote path for uploads
 * @files   files (required) - Files to upload
 * @headers host, username, password, port?, secure?
 */
router.post('/upload/bulk',
    upload.array('files', 10),
    [body('basePath').optional().isString().trim()],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try {
            
            const basePath = (req.body.path as string) || '/';
            const uploadedFiles = req.files as UploadedFile[];

            if (!uploadedFiles || uploadedFiles.length === 0) {
                res.status(400).json(
                    createResponse('No files provided')
                );
                return;
            }

            ftpService = await connectToFTP();
            

            const results = [];
            const tempDir = path.join(__dirname, '../../');
            fs.mkdirSync(tempDir, { recursive: true });

            

            for (const file of uploadedFiles) {
                try {
                    const remotePath = path.posix.join(basePath, file.originalname);
                    const tempFilePath = path.join(tempDir, `${file.path}`);

                    logger.debug(`uploadedFiles ${uploadedFiles?.length} re${remotePath} tp${tempFilePath} ${file.buffer?.length}`)

                    // Write buffer to temp file
                    // fs.writeFileSync(tempFilePath, file.buffer);

                    // Ensure remote directory exists
                    // const remoteDir = path.posix.dirname(remotePath);
                    // TODO: Check Dir exists
                    //   if (remoteDir !== '/') {
                    //     await client.ensureDir(remoteDir);
                    //   }



                    // Upload file
                    await ftpService.uploadFile(tempFilePath, remotePath);

                    // Clean up temp file
                    fs.unlinkSync(tempFilePath);

                    results.push({
                        success: true,
                        originalName: file.originalname,
                        remotePath,
                        size: file.size
                    });

                } catch (error) {
                    logger.error(`Error ${JSON.stringify(error)}`)
                    results.push({
                        success: false,
                        originalName: file.originalname,
                        error: (error as Error).message
                    });
                }
            }

            const successful = results.filter(r => r.success).length;
            const failed = results.filter(r => !r.success).length;

            res.json(createResponse(
                `Bulk upload completed: ${successful} successful, ${failed} failed`,
                {
                    results,
                    summary: { successful, failed, total: results.length }
                }
            ));

        } catch (error) {
            res.status(500).json(
                createResponse('Bulk upload failed', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

/**
 * @route   DELETE /api/ftp/delete
 * @desc    Delete a file or directory
 * @access  Public
 * @body    path (required), type? (file|directory, default: file), recursive? (boolean)
 * @headers host, username, password, port?, secure?
 */
router.delete('/delete',
    [
        body('path').notEmpty().withMessage('Path is required'),
        body('type').optional().isIn(['file', 'directory']).withMessage('Type must be file or directory'),
        body('recursive').optional().isBoolean().withMessage('Recursive must be boolean')
    ],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try {
            
            const { path: remotePath, type = 'file', recursive = false } = req.body;

            ftpService = await connectToFTP();

            if (type === 'directory') {
                if (recursive) {
                    await ftpService.deleteDirectory(remotePath);
                } else {
                    await ftpService.deleteDirectory(remotePath);
                }
            } else {
                await ftpService.deleteFile(remotePath);
            }

            res.json(createResponse(
                `${type} deleted successfully`,
                {
                    path: remotePath,
                    type,
                    recursive
                }
            ));

        } catch (error) {
            res.status(500).json(
                createResponse('Failed to delete item', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

/**
 * @route   DELETE /api/ftp/delete/bulk
 * @desc    Delete multiple files
 * @access  Public
 * @body    paths (required) - Array of file paths to delete
 * @headers host, username, password, port?, secure?
 */
router.delete('/delete/bulk',
    [body('paths').isArray({ min: 1 }).withMessage('Paths array is required')],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;
        try {
            const { paths } = req.body as { paths: any[] };

            ftpService = await connectToFTP();

            const results = [];

            for (const file of paths) {
                try {
                    logger.debug(`File asdsdf ${JSON.stringify(file)}`);
                    if(file.type == 'file'){
                        await ftpService.deleteFile(file.path);
                    }else if(file.type=='folder'){
                        await ftpService.deleteDirectory(file.path, true);
                    }
                    
                    results.push({
                        success: true,
                        path: file.path
                    });
                } catch (error) {
                    results.push({
                        success: false,
                        path: file.path,
                        error: (error as Error).message
                    });
                }
            }

            const successful = results.filter(r => r.success).length;
            const failed = results.filter(r => !r.success).length;

            res.json(createResponse(
                `Bulk delete completed: ${successful} successful, ${failed} failed`,
                {
                    results,
                    summary: { successful, failed, total: results.length }
                }
            ));

        } catch (error) {
            res.status(500).json(
                createResponse('Bulk delete failed', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);



/**
 * @route   PUT /api/ftp/move
 * @desc    Move or rename a file/directory
 * @access  Public
 * @body    fromPath (required), toPath (required)
 * @headers host, username, password, port?, secure?
 */
router.put('/move',
    [
        body('fromPath').notEmpty().withMessage('Source path is required'),
        body('toPath').notEmpty().withMessage('Destination path is required')
    ],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try {
            
            const { fromPath, toPath } = req.body;

            ftpService = await connectToFTP();

            // Ensure destination directory exists
            // const toDir = path.posix.dirname(toPath);
            // TODO: Check Dir exitst
            //   if (toDir !== '/') {
            //     await ftpService.ensureDir(toDir);
            //   }

            // Move/rename file
            await ftpService.moveFile(fromPath, toPath);

            res.json(createResponse(
                'File moved successfully',
                {
                    fromPath,
                    toPath
                }
            ));

        } catch (error) {
            res.status(500).json(
                createResponse('Failed to move file', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

/**
 * @route   POST /api/ftp/directory
 * @desc    Create a directory
 * @access  Public
 * @body    path (required), recursive? (boolean, default: true)
 * @headers host, username, password, port?, secure?
 */
router.post('/directory',
    [
        body('path').notEmpty().withMessage('Directory path is required'),
        body('recursive').optional().isBoolean().withMessage('Recursive must be boolean')
    ],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try {
            
            const { path: dirPath, recursive = true } = req.body;
            logger.debug(`New Directory Name ${dirPath}`);

            ftpService = await connectToFTP();

            if (recursive) {
                await ftpService.createDirectory(dirPath, true);
            } else {
                await ftpService.createDirectory(dirPath);
            }

            res.json(createResponse(
                'Directory created successfully',
                {
                    path: dirPath,
                    recursive
                }
            ));

        } catch (error) {
            res.status(500).json(
                createResponse('Failed to create directory', undefined, (error as Error).message)
            );
        } finally {
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    }
);

router.post('/search',
    [
        body('path').notEmpty().withMessage('Directory path is required'),
        body('pattern').notEmpty().withMessage('pattern is optional'),
        body('recursive').optional().isBoolean().withMessage('Recursive must be boolean')
    ],
    validateErrors,
    async (req: FTPRequest, res: Response): Promise<void> => {
        let ftpService: FTPService | null = null;

        try{
            const { path: dirPath, pattern, recursive = true } = req.body;
            logger.debug(`New Directory Name ${dirPath}`);
            ftpService = await connectToFTP();
            const fileList =  await ftpService.searchFiles(dirPath, pattern);

            res.json(createResponse(
                `Listed ${fileList.length} items from ${dirPath}`,
                {
                    path: dirPath,
                    fileList,
                    count: fileList.length
                }
            ));
        }catch(error){
            res.status(500).json(
                createResponse('Failed to create directory', undefined, (error as Error).message)
            );
        }finally{
            if (ftpService) {
                ftpService.disconnect();
            }
        }
    });

export default router;