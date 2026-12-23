/** What Marketplace or Connections should show the next time it opens; read once. */
export interface MarketplaceRequest {
  tab: "agents" | "apps" | "apis" | "skills";
  /** Fills the search box. */
  query?: string;
  /** Fills the name of the web API to add. */
  name?: string;
  /** Fills the link to its documentation; the owner still looks at it and presses Add. */
  link?: string;
}

let next: MarketplaceRequest | null = null;

export function askMarketplace(request: MarketplaceRequest): void {
  next = request;
}

export function takeMarketplaceRequest(): MarketplaceRequest | null {
  const request = next;
  next = null;
  return request;
}
