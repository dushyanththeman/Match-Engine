import { useState } from 'react';
import { documentAPI } from '../services/api';
import { Upload as UploadIcon, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';

const Upload = () => {
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<'po' | 'grn' | 'invoice'>('po');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [error, setError] = useState<string>('');

  const handleFileSelect = (selectedFile: File) => {
    setFile(selectedFile);
    setError('');
    setUploadStatus('idle');
    setUploadResult(null);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelect(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file to upload');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const result = await documentAPI.upload(file, documentType);
      setUploadResult(result);
      setUploadStatus('success');
      setFile(null);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Upload failed');
      setUploadStatus('error');
    } finally {
      setUploading(false);
    }
  };

  const documentTypes = [
    { value: 'po', label: 'Purchase Order' },
    { value: 'grn', label: 'Goods Receipt Note' },
    { value: 'invoice', label: 'Invoice' },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Document Type Selection */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Document Type</h2>
        <div className="flex space-x-4">
          {documentTypes.map((type) => (
            <button
              key={type.value}
              onClick={() => setDocumentType(type.value as any)}
              className={`flex-1 px-4 py-3 rounded-lg border-2 transition-colors ${
                documentType === type.value
                  ? 'border-primary bg-blue-50 text-primary'
                  : 'border-gray-200 text-neutral hover:border-gray-300'
              }`}
            >
              {type.label}
            </button>
          ))}
        </div>
      </div>

      {/* File Upload Area */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload File</h2>
        
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            file ? 'border-primary bg-blue-50' : 'border-gray-300 hover:border-gray-400'
          }`}
        >
          {file ? (
            <div className="space-y-2">
              <FileText className="w-12 h-12 mx-auto text-primary" />
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-neutral">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
              <button
                onClick={() => setFile(null)}
                className="text-sm text-primary hover:text-blue-700"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <UploadIcon className="w-12 h-12 mx-auto text-neutral" />
              <p className="text-neutral">Drag and drop a file here, or click to select</p>
              <p className="text-xs text-neutral">PDF files only (max 10MB)</p>
              <input
                type="file"
                accept=".pdf"
                onChange={handleFileInput}
                className="hidden"
                id="file-input"
              />
              <label
                htmlFor="file-input"
                className="inline-block px-4 py-2 bg-primary text-white rounded-lg hover:bg-blue-700 cursor-pointer transition-colors"
              >
                Select File
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Upload Button */}
      <button
        onClick={handleUpload}
        disabled={!file || uploading}
        className="w-full px-6 py-3 bg-primary text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
      >
        {uploading ? (
          <>
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
            Extracting data with AI...
          </>
        ) : (
          <>
            <UploadIcon className="w-5 h-5 mr-2" />
            Upload & Process
          </>
        )}
      </button>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start">
          <AlertCircle className="w-5 h-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        </div>
      )}

      {/* Success Message */}
      {uploadStatus === 'success' && uploadResult && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-start mb-4">
            <CheckCircle className="w-5 h-5 text-green-600 mr-3 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-green-800">
                Document uploaded successfully!
              </p>
              <p className="text-xs text-green-700 mt-1">
                Document ID: {uploadResult.documentId}
              </p>
              {uploadResult.matchTriggered && (
                <p className="text-xs text-green-700 mt-1">
                  Matching has been triggered for PO: {uploadResult.parsedData.poNumber || uploadResult.parsedData.poNumber}
                </p>
              )}
            </div>
          </div>

          {/* View Match Result Link */}
          {uploadResult.matchTriggered && uploadResult.parsedData.poNumber && (
            <Link
              to={`/matches/${uploadResult.parsedData.poNumber}`}
              className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
            >
              View Match Result
            </Link>
          )}

          {/* Parsed Data Preview */}
          <details className="mt-4">
            <summary className="text-sm font-medium text-green-800 cursor-pointer hover:text-green-900">
              View Parsed Data
            </summary>
            <pre className="mt-2 text-xs bg-white p-4 rounded-lg overflow-auto max-h-96 border border-green-200">
              {JSON.stringify(uploadResult.parsedData, null, 2)}
            </pre>
          </details>
        </div>
      )}
    </div>
  );
};

export default Upload;
