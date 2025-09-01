# README.md for the project
# FTP REST API - TypeScript Edition

A robust and scalable REST API built with Express.js and TypeScript for managing FTP file operations. This application provides comprehensive file management capabilities including bulk operations, search functionality, and secure file transfers.

## 🚀 Features

- **Complete FTP Operations**: List, upload, download, delete, move, and search files
- **Bulk Operations**: Handle multiple files simultaneously for improved efficiency
- **TypeScript**: Full type safety and better developer experience
- **Security**: Rate limiting, helmet security headers, input validation
- **File Upload**: Support for single and multiple file uploads with size limits
- **Search**: Advanced file search with pattern matching and filters
- **Logging**: Comprehensive Winston-based logging system
- **Docker Support**: Container-ready with multi-stage builds
- **Health Checks**: Built-in health monitoring endpoints
- **Error Handling**: Robust error handling with detailed error messages

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 8.0.0
- Docker (optional)
- Access to an FTP server

## 🛠️ Installation

### Local Development

1. **Clone and setup**
```bash
git clone <repository-url>
cd ftp-rest-api-ts
npm install
```

2. **Build the project**
```bash
npm run build
```

3. **Start development server**
```bash
npm run dev
```

4. **Start production server**
```bash
npm start
```

### Docker Deployment

1. **Build Docker image**
```bash
npm run docker:build
```

2. **Run with Docker**
```bash
npm run docker:run
```

3. **Or use Docker Compose**
```bash
docker-compose up -d
```

## 📡 API Endpoints

### Connection Management
- `POST /api/ftp/connect` - Test FTP connection
- `GET /api/ftp/info` - Get FTP server information

### File Operations
- `GET /api/ftp/list?path=/path` - List files and directories
- `GET /api/ftp/search?pattern=*.txt&path=/&recursive=true` - Search files
- `GET /api/ftp/download?path=/file.txt` - Download file
- `POST /api/ftp/upload` - Upload single file
- `POST /api/ftp/upload/bulk` - Upload multiple files
- `DELETE /api/ftp/delete` - Delete file or directory
- `DELETE /api/ftp/delete/bulk` - Delete multiple files
- `PUT /api/ftp/move` - Move/rename file
- `PUT /api/ftp/move/bulk` - Move multiple files

### System
- `GET /health` - Health check endpoint

## 🔐 Authentication

FTP authentication is handled via request headers:

```typescript
headers: {
  'host': 'ftp.example.com',
  'port': '21', // optional, defaults to 21
  'username': 'your-username',
  'password': 'your-password'
}
```

## 📝 API Usage Examples

### Upload File
```bash
curl -X POST http://localhost:18000/api/ftp/upload \
  -H "host: ftp.example.com" \
  -H "username: ftpuser" \
  -H "password: ftppass" \
  -F "file=@local-file.txt" \
  -F "path=/remote/path/file.txt"
```

### List Files
```bash
curl -X GET "http://localhost:18000/api/ftp/list?path=/" \
  -H "host: ftp.example.com" \
  -H "username: ftpuser" \
  -H "password: ftppass"
```

### Bulk Operations
```bash
curl -X DELETE http://localhost:18000/api/ftp/delete/bulk \
  -H "Content-Type: application/json" \
  -H "host: ftp.example.com" \
  -H "username: ftpuser" \
  -H "password: ftppass" \
  -d '{"paths": ["/file1.txt", "/file2.txt"]}'
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

## 🔧 Development

```bash
# Lint code
npm run lint

# Fix linting issues
npm run lint:fix

# Format code
npm run format

# Watch for changes
npm run watch
```

## 🐳 Docker Configuration

The application includes:
- Multi-stage Docker build for optimized images
- Docker Compose with Nginx reverse proxy
- Health checks and restart policies
- Volume mounts for persistent data

## 📊 Monitoring and Logging

- **Winston Logging**: Structured JSON logs with rotation
- **Health Checks**: Built-in endpoint monitoring
- **Error Tracking**: Comprehensive error logging and handling
- **Performance**: Request timing and resource usage tracking

## 🛡️ Security Features

- **Helmet**: Security headers protection
- **Rate Limiting**: Request throttling
- **Input Validation**: Joi-based validation
- **File Upload Security**: Size limits and type checking
- **Non-root Container**: Docker security best practices

## 📈 Performance

- **Bulk Operations**: Efficient batch processing
- **Connection Pooling**: Optimized FTP connections
- **File Streaming**: Memory-efficient file handling
- **Compression**: Gzip compression for responses

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes with proper TypeScript types
4. Add tests for new functionality
5. Run linting and tests
6. Submit a pull request

## 📜 License

MIT License - see LICENSE file for details