const AVATAR_FIELDS = [
  'avatar_url',
  'foto_perfil_url',
  'foto_perfil',
  'foto_url',
  'foto',
  'imagem_perfil',
  'imagem_url',
  'image_url',
  'profile_picture_url',
  'profile_image',
  'picture',
  'avatar',
];

export function getUserAvatar(user) {
  for (const field of AVATAR_FIELDS) {
    const value = user?.[field];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

export function getUserDisplayName(user) {
  const name =
    user?.nome_completo ||
    user?.nomeCompleto ||
    user?.full_name ||
    user?.fullName ||
    user?.nome ||
    user?.name ||
    user?.email ||
    '';
  if (!name) return 'Cliente';
  return String(name).includes('@')
    ? String(name).split('@')[0]
    : String(name).trim();
}
