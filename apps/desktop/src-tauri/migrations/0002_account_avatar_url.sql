-- 0002 - store the avatar as an absolute URL.
--
-- Steam serves avatars from several CDN hosts and returns the full URL in
-- GetPlayerSummaries; rebuilding it from a hash is guesswork. Store what Valve
-- sent and let the CSP allow-list handle the hosts.

ALTER TABLE account ADD COLUMN avatar_url TEXT;
