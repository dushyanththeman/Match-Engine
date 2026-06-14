interface StatusBadgeProps {
  status: 'matched' | 'partially_matched' | 'mismatch' | 'insufficient_documents';
}

const StatusBadge = ({ status }: StatusBadgeProps) => {
  const getStatusStyles = () => {
    switch (status) {
      case 'matched':
        return 'bg-green-100 text-green-800';
      case 'partially_matched':
        return 'bg-yellow-100 text-yellow-800';
      case 'mismatch':
        return 'bg-red-100 text-red-800';
      case 'insufficient_documents':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = () => {
    switch (status) {
      case 'matched':
        return 'Matched';
      case 'partially_matched':
        return 'Partial';
      case 'mismatch':
        return 'Mismatch';
      case 'insufficient_documents':
        return 'Insufficient';
      default:
        return status;
    }
  };

  return (
    <span className={`px-3 py-1 text-xs font-medium rounded-full ${getStatusStyles()}`}>
      {getStatusLabel()}
    </span>
  );
};

export default StatusBadge;
