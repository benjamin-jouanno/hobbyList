import {BlockList, isIPv4} from "node:net";

export function localNetwork(ip, prefix) {
  if (!isIPv4(ip)) throw Error("Set LAN_IP to the server's private IPv4 address");
  const [a,b] = ip.split(".").map(Number);
  const minimum = a === 10 ? 8 : a === 172 && b >= 16 && b <= 31 ? 12 :
    a === 192 && b === 168 ? 16 : ip === "127.0.0.1" ? 32 : 33;
  if (!Number.isInteger(prefix) || prefix < minimum || prefix > 32) throw Error("Invalid private LAN subnet");
  const network = new BlockList();
  network.addSubnet(ip, prefix);
  return address => isIPv4(address) && network.check(address);
}
