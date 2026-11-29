const bangkokDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function formatBangkok(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unavailable' : bangkokDate.format(date);
}

export function LoanTiming({ checkedOutAt, dueAt, overdue }: {
  checkedOutAt?: string; dueAt?: string; overdue?: boolean;
}) {
  return <div className="loan-timing">
    <p>Checked out (Bangkok time): {checkedOutAt ? <time dateTime={checkedOutAt}>{formatBangkok(checkedOutAt)}</time> : 'Unavailable'}</p>
    <p>Due (Bangkok time): {dueAt ? <time dateTime={dueAt}>{formatBangkok(dueAt)}</time> : 'Unavailable'}</p>
    <p>Loan status: <strong>{typeof overdue === 'boolean' ? (overdue ? 'OVERDUE' : 'ACTIVE') : 'Unavailable'}</strong></p>
  </div>;
}
