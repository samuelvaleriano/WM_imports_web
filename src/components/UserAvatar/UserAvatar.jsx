import { useState } from 'react';
import { getUserAvatar, getUserDisplayName } from '../../utils/userProfile.js';
import styles from './UserAvatar.module.css';

function getInitials(name) {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'C';
  return words.length === 1
    ? words[0].slice(0, 2).toUpperCase()
    : `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export default function UserAvatar({ user, size = 'small', className = '' }) {
  const avatarUrl = getUserAvatar(user);
  const displayName = getUserDisplayName(user);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState('');
  const imageFailed = failedAvatarUrl === avatarUrl;

  return (
    <span
      className={`${styles.avatar} ${styles[size] || ''} ${className}`.trim()}
      role="img"
      aria-label={`Foto de ${displayName}`}
    >
      {avatarUrl && !imageFailed ? (
        <img
          src={avatarUrl}
          alt=""
          onError={() => setFailedAvatarUrl(avatarUrl)}
        />
      ) : (
        <span aria-hidden="true">{getInitials(displayName)}</span>
      )}
    </span>
  );
}
