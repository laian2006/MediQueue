function formatTime(value) {
  return new Date(value).toLocaleTimeString('vi-VN');
}

export default function WaitingList({ tickets }) {
  if (tickets.length === 0) {
    return <p className="staff-empty">Hàng chờ đang trống.</p>;
  }

  return (
    <ol className="staff-queue" aria-label="Danh sách số đang chờ">
      {tickets.map((ticket) => (
        <li key={ticket.ticketId}>
          <strong aria-label={`Số chờ ${ticket.number}`}>{String(ticket.number).padStart(3, '0')}</strong>
          <div className="staff-queue-info"><p>Đang chờ</p><span>Lấy số lúc {formatTime(ticket.createdAt)}</span></div>
        </li>
      ))}
    </ol>
  );
}
