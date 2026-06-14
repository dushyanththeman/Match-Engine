import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { matchAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { Search, Filter } from 'lucide-react';

interface MatchResult {
  _id: string;
  poNumber: string;
  status: 'matched' | 'partially_matched' | 'mismatch' | 'insufficient_documents';
  grns: any[];
  invoices: any[];
  summary: {
    totalPOItems: number;
    matchedItems: number;
    mismatchedItems: number;
    missingInGRN: number;
    missingInInvoice: number;
  };
  lastUpdated: string;
}

const MatchResults = () => {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    loadMatches();
  }, []);

  const loadMatches = async () => {
    try {
      const data = await matchAPI.list(1, 100);
      setMatches(data.results || []);
    } catch (error) {
      console.error('Failed to load matches:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredMatches = matches.filter((match) => {
    const matchesSearch = match.poNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'matched' && match.status === 'matched') ||
      (statusFilter === 'partial' && match.status === 'partially_matched') ||
      (statusFilter === 'mismatch' && match.status === 'mismatch') ||
      (statusFilter === 'insufficient' && match.status === 'insufficient_documents');

    return matchesSearch && matchesStatus;
  });

  const statusFilters = [
    { value: 'all', label: 'All' },
    { value: 'matched', label: 'Matched' },
    { value: 'partial', label: 'Partial' },
    { value: 'mismatch', label: 'Mismatch' },
    { value: 'insufficient', label: 'Insufficient' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-neutral">Loading match results...</div>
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
              placeholder="Search by PO number..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-neutral" />
            <div className="flex space-x-2">
              {statusFilters.map((filter) => (
                <button
                  key={filter.value}
                  onClick={() => setStatusFilter(filter.value)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                    statusFilter === filter.value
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
      </div>

      {/* Results Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        {filteredMatches.length === 0 ? (
          <div className="p-6 text-center text-neutral">
            {matches.length === 0
              ? 'No match results yet. Upload documents to get started.'
              : 'No match results match your filters.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    PO Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Items
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    GRNs
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Invoices
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Last Updated
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredMatches.map((match) => (
                  <tr key={match._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium font-mono text-primary">
                        {match.poNumber}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge status={match.status} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {match.summary?.matchedItems || 0} / {match.summary?.totalPOItems || 0} matched
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {match.grns?.length || 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {match.invoices?.length || 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {new Date(match.lastUpdated).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Link
                        to={`/matches/${match.poNumber}`}
                        className="text-sm text-primary hover:text-blue-700"
                      >
                        View Details
                      </Link>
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

export default MatchResults;
