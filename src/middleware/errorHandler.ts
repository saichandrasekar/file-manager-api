// middleware/errorHandler.ts
import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';
import { FTPError, ValidationError } from '../types/ftp.types';

interface ErrorResponse {
  error: string;
  timestamp: string;
  path: string;
  method: string;
  details?: string;
}

const errorHandler = (
  err: Error | FTPError | ValidationError, 
  req: Request, 
  res: Response, 
  next: NextFunction
): void => {
  logger.info(`${next}`)
  logger.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Default error response
  let errorResponse: ErrorResponse = {
    error: 'Internal server error',
    timestamp: new Date().toISOString(),
    path: req.path,
    method: req.method
  };
  let statusCode = 500;

  // Handle specific error types
  if (err.message.includes('FTP connection failed')) {
    statusCode = 503;
    errorResponse.error = 'Unable to connect to FTP server';
    errorResponse.details = 'Please check your FTP server credentials and network connectivity';
  } else if (err.message.includes('Not connected')) {
    statusCode = 400;
    errorResponse.error = 'FTP connection required';
    errorResponse.details = 'Please establish FTP connection before performing operations';
  } else if (err.message.includes('does not exist')) {
    statusCode = 404;
    errorResponse.error = 'File or directory not found';
  } else if (err.message.includes('Failed to')) {
    statusCode = 400;
    errorResponse.error = err.message;
  } else if (err.message.includes('Missing required FTP connection headers')) {
    statusCode = 400;
    errorResponse.error = 'Missing FTP connection headers';
    errorResponse.details = 'Required headers: host, username, password';
  } else if (err.message.includes('Validation failed')) {
    statusCode = 400;
    errorResponse.error = err.message;
    if ('details' in err) {
      errorResponse.details = (err as ValidationError).details;
    }
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    errorResponse.error = 'File upload error';
    errorResponse.details = err.message;
  }

  res.status(statusCode).json(errorResponse);
};

export default errorHandler;
