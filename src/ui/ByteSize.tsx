import React from 'react';
import { formatBytes } from '../utils/formatters';

interface ByteSizeProps {
  bytes: number;
  decimals?: number;
  className?: string;
}

/** A size such as "4.8 GB". Isolated, so Arabic text around it never turns it into "GB 4.8". */
export const ByteSize: React.FC<ByteSizeProps> = ({ bytes, decimals = 1, className }) => (
  <bdi dir="ltr" className={`whitespace-nowrap ${className ?? ''}`}>
    {formatBytes(bytes, decimals)}
  </bdi>
);
