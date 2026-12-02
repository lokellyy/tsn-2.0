// "Jordan and 2 other friends are going", with avatars. The server only sends friends here.
export default function FriendsGoing({ friends = [], className = '' }) {
  if (!friends.length) return null;
  const [first, ...rest] = friends;
  const label = rest.length === 0
    ? `${first.displayName} is going`
    : `${first.displayName} and ${rest.length} other friend${rest.length > 1 ? 's' : ''} are going`;
  return (
    <div className={`flex items-center gap-2 ${className}`} data-testid="friends-going">
      <div className="flex">
        {friends.slice(0, 3).map((f) => (
          <div key={f._id} className="w-6 h-6 rounded-full border-2 border-white dark:border-gray-800 overflow-hidden bg-gray-200 -ml-2 first:ml-0">
            {f.avatar && <img src={f.avatar} alt="" className="w-full h-full object-cover" />}
          </div>
        ))}
      </div>
      <span className="text-xs font-medium text-green-600 dark:text-green-400 truncate">{label}</span>
    </div>
  );
}
