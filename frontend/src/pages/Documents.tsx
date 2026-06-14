import { useState, useEffect } from 'react';
import { documentAPI } from '../services/api';
import { Search, Filter, Trash2 } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

interface Document {
  _id: string;
  documentType?: string;
  poNumber?: string;
  poDate?: string;
  grnDate?: string;
  invoiceDate?: string;
  createdAt: string;
  updatedAt: string;
}

const Documents = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [poNumberFilter, setPoNumberFilter] = useState('');

  useEffect(() => {
    loadDocuments();
  }, [typeFilter, poNumberFilter]);

  const loadDocuments = async () => {
    try {
      const params: any = {};
      if (typeFilter !== 'all') {
        params.type = typeFilter;
      }
      if (poNumberFilter) {
        params.poNumber = poNumberFilter;
      }
      const data = await documentAPI.list(params);
      setDocuments(data || []);
    } catch (error) {
      console.error('Failed to load documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document?')) {
      return;
    }

    try {
      await documentAPI.delete(id);
      loadDocuments();
    } catch (error) {
      console.error('Failed to delete document:', error);
      alert('Failed to delete document');
    }
  };

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch =
      !searchTerm ||
      (doc.poNumber && doc.poNumber.toLowerCase().includes(searchTerm.toLowerCase())) ||
      doc._id.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const typeFilters = [
    { value: 'all', label: 'All Types' },
    { value: 'po', label: 'Purchase Orders' },
    { value: 'grn', label: 'GRNs' },
    { value: 'invoice', label: 'Invoices' },
  ];

  const getDocumentTypeLabel = (type?: string) => {
    switch (type) {
      case 'po':
        return 'Purchase Order';
      case 'grn':
        return 'Goods Receipt Note';
      case 'invoice':
        return 'Invoice';
      default:
        // Try to infer from the document structure
        if (documents.length > 0) {
          const doc = documents[0];
          if ((doc as any).poNumber && !(doc as any).grnNumber) return 'Purchase Order';
          if ((doc as any).grnNumber) return 'Goods Receipt Note';
          if ((doc as any).invoiceNumber) return 'Invoice';
        }
        return 'Unknown';
    }
  };

  const getDocumentDate = (doc: Document) => {
    return doc.poDate || doc.grnDate || doc.invoiceDate || doc.createdAt;
  };

  const getDocumentNumber = (doc: Document) => {
    return (doc as any).poNumber || (doc as any).grnNumber || (doc as any).invoiceNumber || doc._id;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-neutral">Loading documents...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral" />
            <input
              type="text"
              placeholder="Search by PO number or document ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          {/* Type Filter */}
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-neutral" />
            <div className="flex space-x-2">
              {typeFilters.map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setTypeFilter(filter.value)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                    typeFilter === filter.value
                      ? 'bg-primary text-white'
                      : 'bg-gray-100 text-neutral hover:bg-gray-200'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* PO Number Filter */}
        <div className="mt-4">
          <input
            type="text"
            placeholder="Filter by PO number..."
            value={poNumberFilter}
            onChange={(e) => setPoNumberFilter(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        {filteredDocuments.length === 0 ? (
          <div className="p-6 text-center text-neutral">
            {documents.length === 0
              ? 'No documents uploaded yet.'
              : 'No documents match your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Document Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    PO Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Created
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredDocuments.map((doc) => (
                  <tr key={doc._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-neutral rounded">
                        {doc.documentType || getDocumentTypeLabel(doc.documentType)}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-mono text-gray-900">{getDocumentNumber(doc)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {doc.poNumber ? (
                        <span className="text-sm font-mono text-primary">{doc.poNumber}</span>
                      ) : (
                        <span className="text-sm text-neutral">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {new Date(getDocumentDate(doc)).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {new Date(doc.createdAt).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => handleDelete(doc._id)}
                        className="text-red-600 hover:text-red-800"
                        title="Delete document"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Documents;
