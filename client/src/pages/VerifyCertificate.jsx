import { useParams } from 'react-router-dom';
import { useFetch } from '../hooks';
import { Spinner } from '../components/ui';
import { fmtDate } from '../utils/format';

export default function VerifyCertificate() {
  const { no } = useParams();
  const { data, loading, error } = useFetch(`/certificates/${encodeURIComponent(no)}/verify`);
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-extrabold">Certificate verification</h1>
      {loading && <Spinner />}
      {error && <div className="card mt-6 border-red-200 p-6"><p className="font-semibold text-red-700">✗ Not valid</p><p className="mt-1 text-sm text-gray-600">No certificate with the number <b>{no}</b> was issued by ConvoManage.</p></div>}
      {data && (
        <div className="card mt-6 border-emerald-200 p-6">
          <p className="font-semibold text-emerald-700">✓ Valid certificate</p>
          <dl className="mt-4 grid grid-cols-[150px_1fr] gap-y-2 text-sm">
            <dt className="text-gray-500">Certificate No.</dt><dd className="font-semibold">{data.certificate.certificateNo}</dd>
            <dt className="text-gray-500">Issued to</dt><dd className="font-semibold">{data.certificate.userName}</dd>
            <dt className="text-gray-500">Conference</dt><dd>{data.certificate.conferenceTitle}</dd>
            <dt className="text-gray-500">Attendance</dt><dd>{data.certificate.sessionsAttended} of {data.certificate.totalSessions} sessions</dd>
            <dt className="text-gray-500">Issued on</dt><dd>{fmtDate(data.certificate.issuedAt)}</dd>
          </dl>
        </div>
      )}
    </div>
  );
}
