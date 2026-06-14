import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { matchAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { FileText, ArrowLeft, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ItemMatch {
  itemCode: string;
  sku: string;
  description: string;
  poQty: number;
  totalGrnQty: number;
  totalInvoiceQty: number;
  status: 'matched' | 'mismatch' | 'partial';
  discrepancies: string[];
}

interface MatchResult {
  _id: string;
  poNumber: string;
  status: 'matched' | 'partially_matched' | 'mismatch' | 'insufficient_documents';
  po: any;
  grns: any[];
  invoices: any[];
  itemMatches: ItemMatch[];
  discrepancies: string[];
  summary: {
    totalPOItems: number;
    matchedItems: number;
    mismatchedItems: number;
    missingInGRN: number;
    missingInInvoice: number;
  };
  lastUpdated: string;
}

const MatchDetail = () => {
  const { poNumber } = useParams<{ poNumber: string }>();
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (poNumber) {
      loadMatchResult();
    }
  }, [poNumber]);

  const loadMatchResult = async () => {
    try {
      const data = await matchAPI.getByPoNumber(poNumber!);
      setMatchResult(data);
    } catch (error) {
      console.error('Failed to load match result:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleItemExpansion = (itemCode: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemCode)) {
      newExpanded.delete(itemCode);
    } else {
      newExpanded.add(itemCode);
    }
    setExpandedItems(newExpanded);
  };

  const getItemRowColor = (status: string) => {
    switch (status) {
      case 'matched':
        return 'bg-green-50';
      case 'partial':
        return 'bg-yellow-50';
      case 'mismatch':
        return 'bg-red-50';
      default:
        return '';
    }
  };

  const getDiscrepancyLabel = (discrepancy: string) => {
    const labels: Record<string, string> = {
      'grn_qty_exceeds_po_qty': 'GRN quantity exceeds PO quantity',
      'invoice_qty_exceeds_po_qty': 'Invoice quantity exceeds PO quantity',
      'invoice_qty_exceeds_grn_qty': 'Invoice quantity exceeds GRN quantity',
      'invoice_date_after_po_date': 'Invoice date after PO date',
      'item_missing_in_po': 'Item missing in PO',
      'missing_in_grn': 'Missing in GRN',
      'missing_in_invoice': 'Missing in Invoice',
      'po_not_found': 'PO not found',
      'no_grn_or_invoice': 'No GRN or Invoice',
      'duplicate_po': 'Duplicate PO',
    };
    return labels[discrepancy] || discrepancy;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-neutral">Loading match details...</div>
      </div>
    );
  }

  if (!matchResult) {
    return (
      <div className="text-center text-neutral py-12">
        Match result not found for PO: {poNumber}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link to="/matches" className="text-neutral hover:text-gray-900">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 font-mono">{matchResult.poNumber}</h1>
            <div className="flex items-center space-x-2 mt-1">
              <StatusBadge status={matchResult.status} />
              <span className="text-sm text-neutral">
                Last updated: {new Date(matchResult.lastUpdated).toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <p className="text-xs font-medium text-neutral uppercase">Total Items</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{matchResult.summary.totalPOItems}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <p className="text-xs font-medium text-neutral uppercase">Matched</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{matchResult.summary.matchedItems}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <p className="text-xs font-medium text-neutral uppercase">Mismatched</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{matchResult.summary.mismatchedItems}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <p className="text-xs font-medium text-neutral uppercase">Missing in GRN</p>
          <p className="text-2xl font-bold text-yellow-600 mt-1">{matchResult.summary.missingInGRN}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
          <p className="text-xs font-medium text-neutral uppercase">Missing in Invoice</p>
          <p className="text-2xl font-bold text-yellow-600 mt-1">{matchResult.summary.missingInInvoice}</p>
        </div>
      </div>

      {/* Document Summary */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Linked Documents</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* PO */}
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <FileText className="w-5 h-5 text-primary" />
              <span className="font-medium text-gray-900">Purchase Order</span>
            </div>
            {matchResult.po ? (
              <p className="text-sm text-neutral font-mono">{matchResult.po.poNumber}</p>
            ) : (
              <p className="text-sm text-neutral">Not uploaded</p>
            )}
          </div>

          {/* GRNs */}
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <FileText className="w-5 h-5 text-primary" />
              <span className="font-medium text-gray-900">Goods Receipt Notes</span>
            </div>
            <p className="text-sm text-neutral">{matchResult.grns?.length || 0} documents</p>
          </div>

          {/* Invoices */}
          <div className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-2">
              <FileText className="w-5 h-5 text-primary" />
              <span className="font-medium text-gray-900">Invoices</span>
            </div>
            <p className="text-sm text-neutral">{matchResult.invoices?.length || 0} documents</p>
          </div>
        </div>
      </div>

      {/* Discrepancies */}
      {matchResult.discrepancies && matchResult.discrepancies.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Discrepancies</h2>
          <div className="flex flex-wrap gap-2">
            {matchResult.discrepancies.map((discrepancy, index) => (
              <span
                key={index}
                className="px-3 py-1 text-sm bg-red-100 text-red-800 rounded-full"
              >
                {getDiscrepancyLabel(discrepancy)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Item Matches */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Item-Level Matches</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  SKU/Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  Description
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  PO Qty
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  Total GRN Qty
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  Total Invoice Qty
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-neutral uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {matchResult.itemMatches.map((item) => (
                <>
                  <tr key={item.itemCode} className={getItemRowColor(item.status)}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-mono text-gray-900">{item.itemCode}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {item.description}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral font-mono">
                      {item.poQty}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral font-mono">
                      {item.totalGrnQty}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral font-mono">
                      {item.totalInvoiceQty}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <StatusBadge status={item.status === 'partial' ? 'partially_matched' : item.status} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => toggleItemExpansion(item.itemCode)}
                        className="text-primary hover:text-blue-700"
                      >
                        {expandedItems.has(item.itemCode) ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </button>
                    </td>
                  </tr>
                  {expandedItems.has(item.itemCode) && (
                    <tr className={getItemRowColor(item.status)}>
                      <td colSpan={7} className="px-6 py-4">
                        {item.discrepancies.length > 0 ? (
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-neutral">Discrepancies:</p>
                            <div className="flex flex-wrap gap-2">
                              {item.discrepancies.map((disc, index) => (
                                <span
                                  key={index}
                                  className="px-2 py-1 text-xs bg-red-100 text-red-800 rounded"
                                >
                                  {getDiscrepancyLabel(disc)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-neutral">No discrepancies</p>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MatchDetail;
