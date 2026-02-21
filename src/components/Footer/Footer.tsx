import { memo } from 'react';

export const Footer = memo(function Footer() {
  return (
    <footer className="flex-none text-center py-2">
      <p className="text-[8px] opacity-50">
        &copy; 199X RPG SOFT - PRESS START TO REBOOT
      </p>
    </footer>
  );
});
