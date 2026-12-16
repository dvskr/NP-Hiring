import { BlockList, isIPv4, isIPv6 } from 'node:net';

const IPV4_REFUSED: readonly (readonly [string, number])[] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['168.63.129.16', 32],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

const IPV6_REFUSED: readonly (readonly [string, number])[] = [
  ['::', 3],
  ['4000::', 2],
  ['8000::', 1],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
];

function blockList(ranges: readonly (readonly [string, number])[], family: 'ipv4' | 'ipv6'): BlockList {
  const list = new BlockList();
  for (const [network, prefix] of ranges) list.addSubnet(network, prefix, family);
  return list;
}

const REFUSED_V4 = blockList(IPV4_REFUSED, 'ipv4');
const REFUSED_V6 = blockList(IPV6_REFUSED, 'ipv6');

export function isPublicAddress(address: string): boolean {
  try {
    if (isIPv4(address)) return !REFUSED_V4.check(address, 'ipv4');
    if (isIPv6(address) && !address.includes('%')) return !REFUSED_V6.check(address, 'ipv6');
  } catch {
    return false;
  }
  return false;
}
