import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { matchAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { Upload, FileText, Scale, CheckCircle, XCircle, Clock } from 'lucide-react';

interface MatchSummary {
  total: number;
  matched: number;
  mismatched: number;
  insufficient: number;
}

interface RecentMatch {
  _id: string;
  poNumber: string;
  status: 'matched' | 'partially_matched' | 'mismatch' | 'insufficient_documents';
  grns: any[];
  invoices: any[];
  lastUpdated: string;
}

const Dashboard = () => {
  const [summary, setSummary] = useState<MatchSummary>({
    total: 0,
    matched: 0,
    mismatched: 0,
    insufficient: 0,
  });
  const [recentMatches, setRecentMatches] = useState<RecentMatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const data = await matchAPI.list(1, 10);
      const results = data.results || [];

      // Calculate summary
      const summary: MatchSummary = {
        total: results.length,
        matched: results.filter((m: any) => m.status === 'matched').length,
        mismatched: results.filter((m: any) => m.status === 'mismatch').length,
        insufficient: results.filter((m: any) => m.status === 'insufficient_documents').length,
      };

      setSummary(summary);
      setRecentMatches(results);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const summaryCards = [
    {
      name: 'Total POs',
      value: summary.total,
      icon: FileText,
      color: 'bg-blue-500',
    },
    {
      name: 'Matched',
      value: summary.matched,
      icon: CheckCircle,
      color: 'bg-green-500',
    },
    {
      name: 'Mismatched',
      value: summary.mismatched,
      icon: XCircle,
      color: 'bg-red-500',
    },
    {
      name: 'Pending/Insufficient',
      value: summary.insufficient,
      icon: Clock,
      color: 'bg-yellow-500',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-neutral">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {summaryCards.map((card) => (
          <div
            key={card.name}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-6"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-neutral">{card.name}</p>
                <p className="text-3xl font-bold text-gray-900 mt-2">{card.value}</p>
              </div>
              <div className={`${card.color} p-3 rounded-lg`}>
                <card.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Quick Actions</h2>
        <Link
          to="/upload"
          className="inline-flex items-center px-4 py-2 bg-primary text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Upload className="w-4 h-4 mr-2" />
          Upload Document
        </Link>
      </div>

      {/* Recent Match Results */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Recent Match Results</h2>
        </div>
        {recentMatches.length === 0 ? (
          <div className="p-6 text-center text-neutral">
            No match results yet. Upload documents to get started.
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
                    GRNs
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Invoices
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                    Last Updated
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {recentMatches.map((match) => (
                  <tr key={match._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Link
                        to={`/matches/${match.poNumber}`}
                        className="text-sm font-medium text-primary hover:text-blue-700 font-mono"
                      >
                        {match.poNumber}
                      </Link>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge status={match.status} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {match.grns?.length || 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {match.invoices?.length || 0}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral">
                      {new Date(match.lastUpdated).toLocaleDateString()}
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

export default Dashboard;
