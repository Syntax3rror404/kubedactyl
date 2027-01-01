/* eslint-disable */
/* tslint:disable */
// @ts-nocheck
/*
 * ---------------------------------------------------------------
 * ## THIS FILE WAS GENERATED VIA SWAGGER-TYPESCRIPT-API        ##
 * ##                                                           ##
 * ## AUTHOR: acacode                                           ##
 * ## SOURCE: https://github.com/acacode/swagger-typescript-api ##
 * ---------------------------------------------------------------
 */

export interface ApiAcceptInviteRequest {
  /** @example "Alice" */
  displayName?: string;
  /** @example "a-long-password" */
  password: string;
  token: string;
  /**
   * Username is ignored when the invite names one.
   * @example "alice"
   */
  username?: string;
}

export interface ApiBranding {
  favicon?: string;
  logo?: string;
  /** @example "Acme Panel" */
  name: string;
  /** @example "Run by the Acme team" */
  tagline: string;
}

export interface ApiCreateInviteRequest {
  /**
   * @maxLength 200
   * @example "Alice from the support team"
   */
  note?: string;
  /** Reset creates a link that sets a new password for the existing account Username (users: accounts they own). */
  reset?: boolean;
  /** @example "admin" */
  role?: V1Alpha1UserRole;
  /** Shares are servers of the caller the subuser sees once the account exists. */
  shares?: V1Alpha1InviteShare[];
  /** Subuser invites a subuser of the caller (role user). Users always invite subusers. */
  subuser?: boolean;
  /** @example "alice" */
  username?: string;
}

export interface ApiCreateTokenRequest {
  /**
   * ExpiresInDays is the lifetime of the token (days), from 1 to the longest API token lifetime of the panel.
   * @example 90
   */
  expiresInDays: number;
  /**
   * @maxLength 64
   * @example "ci"
   */
  name: string;
}

export interface ApiCreateUserRequest {
  /** @example "Alice" */
  displayName?: string;
  /** @example "alice@example.com" */
  email?: string;
  /** MustChangePassword makes the user replace the password after signing in. */
  mustChangePassword?: boolean;
  /** @example "a-long-password" */
  password: string;
  /** @example "admin" */
  role?: V1Alpha1UserRole;
  /** @example "alice" */
  username: string;
}

export interface ApiCreatedInvite {
  createdAt: string;
  /** @example "admin" */
  createdBy?: string;
  /** Expired invites stay listed until they are revoked; their link no longer works. */
  expired: boolean;
  expiresAt: string;
  /** @example "1a2b3c4d5e6f" */
  id: string;
  /** @example "Alice from the support team" */
  note?: string;
  /**
   * Owner is set for an invite of a subuser: the account will see the servers this user shares.
   * @example "bob"
   */
  owner?: string;
  /** Reset links set a new password for the existing account Username. */
  reset: boolean;
  /** @example "admin" */
  role: V1Alpha1UserRole;
  /** Shares are the servers the subuser sees once the account exists. */
  shares: V1Alpha1InviteShare[];
  /** @example "1a2b3c4d5e6f.…" */
  token: string;
  /**
   * Username is the name the account gets; empty lets the invited person choose it.
   * @example "alice"
   */
  username?: string;
}

export interface ApiCreatedToken {
  createdAt: string;
  /** ExpiresAt is the end of the token: its own expiry or the longest API token lifetime of the panel. */
  expiresAt: string;
  /** @example "1a2b3c4d5e6f" */
  id: string;
  /** @example "ci" */
  name: string;
  /** @example "xyz_1a2b3c4d5e6f_…" */
  token: string;
}

export interface ApiErrorResponse {
  /** @example "not found" */
  error: string;
  /** Fields holds validation errors per field or variable. */
  fields?: Record<string, string>;
}

export interface ApiInviteDetails {
  expiresAt: string;
  /** Reset links set a new password for the account Username instead of creating one. */
  reset: boolean;
  /**
   * Username is set when the name was chosen for the invited person; they cannot change it.
   * @example "alice"
   */
  username?: string;
}

export interface ApiInviteView {
  createdAt: string;
  /** @example "admin" */
  createdBy?: string;
  /** Expired invites stay listed until they are revoked; their link no longer works. */
  expired: boolean;
  expiresAt: string;
  /** @example "1a2b3c4d5e6f" */
  id: string;
  /** @example "Alice from the support team" */
  note?: string;
  /**
   * Owner is set for an invite of a subuser: the account will see the servers this user shares.
   * @example "bob"
   */
  owner?: string;
  /** Reset links set a new password for the existing account Username. */
  reset: boolean;
  /** @example "admin" */
  role: V1Alpha1UserRole;
  /** Shares are the servers the subuser sees once the account exists. */
  shares: V1Alpha1InviteShare[];
  /**
   * Username is the name the account gets; empty lets the invited person choose it.
   * @example "alice"
   */
  username?: string;
}

export interface ApiLegalTexts {
  legalNotice: string;
  privacyPolicy: string;
}

export interface ApiLoginRequest {
  /**
   * @maxLength 1024
   * @example "secret-password"
   */
  password: string;
  /**
   * @maxLength 64
   * @example "admin"
   */
  username: string;
}

export interface ApiLoginResponse {
  expiresAt: string;
  token: string;
  user: ApiUserView;
}

export interface ApiModuleVersion {
  /** @example "client-go" */
  name: string;
  /** @example "v0.37.1" */
  version: string;
}

export interface ApiOIDCSignIn {
  enabled: boolean;
  /**
   * Name is shown on the button: "Sign in with <name>".
   * @example "Keycloak"
   */
  name: string;
}

export interface ApiRequestRates {
  panel?: KubeRate | null;
  user: KubeRate;
}

export interface ApiSettingsView {
  /**
   * AllowClusterIP lets server owners publish a server without a load balancer, only inside the
   * cluster (service type ClusterIP).
   * +optional
   */
  allowClusterIP?: boolean;
  /**
   * AllowPrivateNetworks lets game servers reach private networks (other namespaces,
   * nodes, the Kubernetes API, the LAN). By default every user namespace gets a network
   * policy that only allows the internet, the cluster DNS and the user's own servers.
   * +optional
   */
  allowPrivateNetworks?: boolean;
  /**
   * APITokenMaxDays is the longest lifetime of an API token (days). Empty: uses 90. It also limits the
   * tokens created before, counted from their creation.
   * +optional
   * +kubebuilder:validation:Minimum=1
   * +kubebuilder:validation:Maximum=3650
   */
  apiTokenMaxDays?: number;
  /**
   * BrandLogo is the logo as a data URL (PNG, JPEG, GIF, WebP, SVG or ICO, at most 128 KiB).
   * Empty: uses the built-in logo.
   * +optional
   * +kubebuilder:validation:MaxLength=180000
   */
  brandLogo?: string;
  /**
   * BrandName and BrandTagline replace "Kubedactyl" and "Game servers on Kubernetes" in the
   * sidebar, on the sign-in page and in the browser title (the footer keeps the software name).
   * +optional
   * +kubebuilder:validation:MaxLength=40
   */
  brandName?: string;
  /**
   * +optional
   * +kubebuilder:validation:MaxLength=80
   */
  brandTagline?: string;
  /**
   * DefaultLoadBalancerPool is preselected for new servers (one of LoadBalancerPools).
   * +optional
   */
  defaultLoadBalancerPool?: string;
  /**
   * DefaultStorageClass is preselected for new servers (one of StorageClasses).
   * +optional
   */
  defaultStorageClass?: string;
  /**
   * DisableAPIDocs turns the API documentation (API reference at /api-docs) off. The API itself
   * keeps working.
   * +optional
   */
  disableApiDocs?: boolean;
  /**
   * EggLibraries are git repositories (https://<host>/<owner>/<repo>) whose eggs the egg
   * library on the eggs page lists. The panel reads them when the library is opened and keeps
   * nothing of them in the cluster.
   * +optional
   * +kubebuilder:validation:MaxItems=20
   */
  eggLibraries?: string[];
  /**
   * ExternalDomain is shown to users as the server address (domain:port) instead of the load
   * balancer IP. Empty: shows the IP.
   * +optional
   */
  externalDomain?: string;
  /**
   * Favicon is the icon of the browser tab as a data URL (same formats and limit as the logo).
   * Empty: uses the built-in icon.
   * +optional
   * +kubebuilder:validation:MaxLength=180000
   */
  favicon?: string;
  /**
   * KubeAPIQPS limits the requests the panel sends to the Kubernetes API (per second, bursts of
   * twice that). Empty: uses 50. It applies at once.
   * +optional
   * +kubebuilder:validation:Minimum=5
   * +kubebuilder:validation:Maximum=1000
   */
  kubeApiQps?: number;
  /**
   * KubeAPIUserQPS limits the requests one user may send to the panel (per second, bursts of twice
   * that). Empty: uses 10. More are refused with 429, so one user cannot use up KubeAPIQPS for everybody.
   * +optional
   * +kubebuilder:validation:Minimum=1
   * +kubebuilder:validation:Maximum=200
   */
  kubeApiUserQps?: number;
  /**
   * LegalNotice (imprint) and PrivacyPolicy are Markdown texts linked in the footer of every
   * page, also before sign-in.
   * +optional
   * +kubebuilder:validation:MaxLength=20000
   */
  legalNotice?: string;
  /**
   * LoadBalancerPools are the Cilium LB IPAM pools servers may take their address from.
   * +optional
   */
  loadBalancerPools?: string[];
  /**
   * OIDC signs users in through an OpenID Connect identity provider (single sign-on). The client
   * secret is kept in a Secret, not here.
   * +optional
   */
  oidc?: V1Alpha1OIDCSettings;
  /** OIDCClientSecretSet tells administrators whether a client secret is stored (always false for users). */
  oidcClientSecretSet: boolean;
  /**
   * +optional
   * +kubebuilder:validation:MaxLength=20000
   */
  privacyPolicy?: string;
  /** ResourceVersion identifies the settings shown to the administrator. Empty before the first save. */
  resourceVersion: string;
  /**
   * SecretsSet names the app's secrets that are stored (administrators only).
   * @example ["smtpPassword"]
   */
  secretsSet?: string[];
  /**
   * ServerNotice is shown to users every time they open one of their servers (plain text).
   * +optional
   * +kubebuilder:validation:MaxLength=2000
   */
  serverNotice?: string;
  /**
   * SessionHours is how long a sign-in lasts (hours). Empty: uses 12. It applies to every session, so
   * shortening it also ends older sessions.
   * +optional
   * +kubebuilder:validation:Minimum=1
   * +kubebuilder:validation:Maximum=720
   */
  sessionHours?: number;
  /**
   * SpeedtestServer is the internet server the speedtest of the nodes measures against: an
   * address with the speedtest API of Cloudflare (GET /__down?bytes=N, POST /__up) below it.
   * Empty: https://speed.cloudflare.com.
   * +optional
   * +kubebuilder:validation:MaxLength=2000
   */
  speedtestServer?: string;
  /**
   * StorageClasses are the storage classes servers may use for their volume.
   * +optional
   */
  storageClasses?: string[];
  /**
   * SubusersPerUser is how many subusers (accounts and invites) every user may create for
   * their servers. Empty: uses 10. 0 = off.
   * +optional
   * +kubebuilder:validation:Minimum=0
   * +kubebuilder:validation:Maximum=100
   */
  subusersPerUser?: number;
}

export interface ApiSetupRequest {
  /** @example "Administrator" */
  displayName?: string;
  email?: string;
  /** @example "a-long-password" */
  password: string;
  /** Token is the one-time setup token from the panel log (or the setup token of the environment). */
  token: string;
  /** @example "admin" */
  username: string;
}

export interface ApiSetupStatus {
  required: boolean;
}

export interface ApiStartSpeedtestRequest {
  browser?: SpeedtestResult | null;
}

export interface ApiStartUpgradeRequest {
  /** @example "0.2.4" */
  version: string;
}

export interface ApiTokenView {
  createdAt: string;
  /** ExpiresAt is the end of the token: its own expiry or the longest API token lifetime of the panel. */
  expiresAt: string;
  /** @example "1a2b3c4d5e6f" */
  id: string;
  /** @example "ci" */
  name: string;
}

export interface ApiUpdatePasswordRequest {
  /** @maxLength 1024 */
  current: string;
  /** @maxLength 1024 */
  new: string;
  /** RevokeTokens also revokes every API token of the user (after a leak). */
  revokeTokens?: boolean;
}

export interface ApiUpdateSettingsRequest {
  /**
   * AllowClusterIP lets server owners publish a server without a load balancer, only inside the
   * cluster (service type ClusterIP).
   * +optional
   */
  allowClusterIP?: boolean;
  /**
   * AllowPrivateNetworks lets game servers reach private networks (other namespaces,
   * nodes, the Kubernetes API, the LAN). By default every user namespace gets a network
   * policy that only allows the internet, the cluster DNS and the user's own servers.
   * +optional
   */
  allowPrivateNetworks?: boolean;
  /**
   * APITokenMaxDays is the longest lifetime of an API token (days). Empty: uses 90. It also limits the
   * tokens created before, counted from their creation.
   * +optional
   * +kubebuilder:validation:Minimum=1
   * +kubebuilder:validation:Maximum=3650
   */
  apiTokenMaxDays?: number;
  /**
   * BrandLogo is the logo as a data URL (PNG, JPEG, GIF, WebP, SVG or ICO, at most 128 KiB).
   * Empty: uses the built-in logo.
   * +optional
   * +kubebuilder:validation:MaxLength=180000
   */
  brandLogo?: string;
  /**
   * BrandName and BrandTagline replace "Kubedactyl" and "Game servers on Kubernetes" in the
   * sidebar, on the sign-in page and in the browser title (the footer keeps the software name).
   * +optional
   * +kubebuilder:validation:MaxLength=40
   */
  brandName?: string;
  /**
   * +optional
   * +kubebuilder:validation:MaxLength=80
   */
  brandTagline?: string;
  /**
   * DefaultLoadBalancerPool is preselected for new servers (one of LoadBalancerPools).
   * +optional
   */
  defaultLoadBalancerPool?: string;
  /**
   * DefaultStorageClass is preselected for new servers (one of StorageClasses).
   * +optional
   */
  defaultStorageClass?: string;
  /**
   * DisableAPIDocs turns the API documentation (API reference at /api-docs) off. The API itself
   * keeps working.
   * +optional
   */
  disableApiDocs?: boolean;
  /**
   * EggLibraries are git repositories (https://<host>/<owner>/<repo>) whose eggs the egg
   * library on the eggs page lists. The panel reads them when the library is opened and keeps
   * nothing of them in the cluster.
   * +optional
   * +kubebuilder:validation:MaxItems=20
   */
  eggLibraries?: string[];
  /**
   * ExternalDomain is shown to users as the server address (domain:port) instead of the load
   * balancer IP. Empty: shows the IP.
   * +optional
   */
  externalDomain?: string;
  /**
   * Favicon is the icon of the browser tab as a data URL (same formats and limit as the logo).
   * Empty: uses the built-in icon.
   * +optional
   * +kubebuilder:validation:MaxLength=180000
   */
  favicon?: string;
  /**
   * KubeAPIQPS limits the requests the panel sends to the Kubernetes API (per second, bursts of
   * twice that). Empty: uses 50. It applies at once.
   * +optional
   * +kubebuilder:validation:Minimum=5
   * +kubebuilder:validation:Maximum=1000
   */
  kubeApiQps?: number;
  /**
   * KubeAPIUserQPS limits the requests one user may send to the panel (per second, bursts of twice
   * that). Empty: uses 10. More are refused with 429, so one user cannot use up KubeAPIQPS for everybody.
   * +optional
   * +kubebuilder:validation:Minimum=1
   * +kubebuilder:validation:Maximum=200
   */
  kubeApiUserQps?: number;
  /**
   * LegalNotice (imprint) and PrivacyPolicy are Markdown texts linked in the footer of every
   * page, also before sign-in.
   * +optional
   * +kubebuilder:validation:MaxLength=20000
   */
  legalNotice?: string;
  /**
   * LoadBalancerPools are the Cilium LB IPAM pools servers may take their address from.
   * +optional
   */
  loadBalancerPools?: string[];
  /**
   * OIDC signs users in through an OpenID Connect identity provider (single sign-on). The client
   * secret is kept in a Secret, not here.
   * +optional
   */
  oidc?: V1Alpha1OIDCSettings;
  /** OIDCClientSecret replaces the stored client secret (empty removes it); omitted keeps it. */
  oidcClientSecret?: string | null;
  /**
   * +optional
   * +kubebuilder:validation:MaxLength=20000
   */
  privacyPolicy?: string;
  /** ResourceVersion from GET /settings. Send it to reject changes based on an outdated form. */
  resourceVersion?: string;
  /** Secrets replaces the app's secrets named here (empty removes one); those left out keep theirs. */
  secrets?: Record<string, string>;
  /**
   * ServerNotice is shown to users every time they open one of their servers (plain text).
   * +optional
   * +kubebuilder:validation:MaxLength=2000
   */
  serverNotice?: string;
  /**
   * SessionHours is how long a sign-in lasts (hours). Empty: uses 12. It applies to every session, so
   * shortening it also ends older sessions.
   * +optional
   * +kubebuilder:validation:Minimum=1
   * +kubebuilder:validation:Maximum=720
   */
  sessionHours?: number;
  /**
   * SpeedtestServer is the internet server the speedtest of the nodes measures against: an
   * address with the speedtest API of Cloudflare (GET /__down?bytes=N, POST /__up) below it.
   * Empty: https://speed.cloudflare.com.
   * +optional
   * +kubebuilder:validation:MaxLength=2000
   */
  speedtestServer?: string;
  /**
   * StorageClasses are the storage classes servers may use for their volume.
   * +optional
   */
  storageClasses?: string[];
  /**
   * SubusersPerUser is how many subusers (accounts and invites) every user may create for
   * their servers. Empty: uses 10. 0 = off.
   * +optional
   * +kubebuilder:validation:Minimum=0
   * +kubebuilder:validation:Maximum=100
   */
  subusersPerUser?: number;
}

export interface ApiUpdateUserRequest {
  disabled?: boolean;
  displayName?: string;
  email?: string;
  /** MustChangePassword makes the user replace the password after the next sign-in. */
  mustChangePassword?: boolean;
  password?: string;
  role?: V1Alpha1UserRole;
}

export interface ApiUpgradeStatus {
  /** @example "oci://ghcr.io/example/charts/panel" */
  chart?: string;
  checkedAt?: string;
  /** @example "0.2.3" */
  current: string;
  /** Enabled is false without the chart value selfUpgrade.enabled. */
  enabled: boolean;
  error?: string;
  /**
   * IntervalSeconds is how often the registry is checked.
   * @example 600
   */
  intervalSeconds: number;
  jobs: SelfupgradeJob[];
  /** @example "0.2.4" */
  latest?: string;
  /** Newer lists the versions above the current one, highest first. */
  newer: string[];
}

export interface ApiUserView {
  createdAt: string;
  disabled: boolean;
  /** @example "Alice" */
  displayName?: string;
  /** @example "alice@example.com" */
  email?: string;
  /** HasPassword is false for accounts that sign in only through the identity provider. */
  hasPassword: boolean;
  lastLoginAt?: string;
  /** MustChangePassword is true while the user has to replace the password set by an administrator. */
  mustChangePassword: boolean;
  /** @example "kubedactyl-user-alice" */
  namespace?: string;
  /**
   * OIDC is the user of the identity provider the account is linked to (which sets display name, email and
   * role); null for accounts that are not linked.
   */
  oidc?: V1Alpha1OIDCIdentity | null;
  /**
   * Owner is set for a subuser: the user whose shared servers it sees. A subuser has no namespace.
   * @example "bob"
   */
  owner?: string;
  /** @example "admin" */
  role: V1Alpha1UserRole;
  /**
   * Servers counts the servers of the user, for a subuser the servers shared with it.
   * @example 2
   */
  servers: number;
  tokens: ApiTokenView[];
  /** @example "alice" */
  username: string;
}

export interface ApiVersions {
  /** @example "go1.27.1" */
  go: string;
  modules: ApiModuleVersion[];
}

export interface AppsettingsPool {
  /**
   * Blocks are the address ranges ("10.0.0.0/24" or "10.0.0.10-10.0.0.20").
   * @example ["192.168.1.60-192.168.1.120"]
   */
  blocks: string[];
  conflict: boolean;
  disabled: boolean;
  /**
   * Families split the addresses by IP family (IPv4 first), counted by the panel: Cilium counts both
   * together. Only the pools API and the health check fill them in.
   */
  families?: AppsettingsPoolFamily[];
  ipsAvailable: number;
  /**
   * IPs as reported by Cilium in the pool status (-1 when unknown). Numbers, not integers:
   * an IPv6 block holds more addresses than an int64 (a /64 has 2^64).
   */
  ipsTotal: number;
  ipsUsed: number;
  /** @example "general-pool" */
  name: string;
  reason?: string;
  /** Selectable is false when the pool cannot be targeted by service labels. */
  selectable: boolean;
  /** ServiceLabels are set on a server's service so that the pool selects it. */
  serviceLabels: Record<string, string>;
}

export interface AppsettingsPoolFamily {
  available: number;
  family: "IPv4" | "IPv6";
  total: number;
  used: number;
}

export interface AppsettingsStorageClass {
  allowVolumeExpansion: boolean;
  /** IsDefault is true for the cluster default storage class. */
  isDefault: boolean;
  /** @example "longhorn" */
  name: string;
  /** @example "driver.longhorn.io" */
  provisioner: string;
  /** @example "Retain" */
  reclaimPolicy: string;
  /** @example "Immediate" */
  volumeBindingMode: string;
}

export interface ChecksCheck {
  /** @example "metrics" */
  id: string;
  /** @example "Metrics server" */
  label: string;
  /** @example "metrics.k8s.io is not available, no CPU and memory usage" */
  message?: string;
  status: "ok" | "warning" | "error" | "skipped" | "info";
}

export type ChecksStatus = "ok" | "warning" | "error" | "skipped" | "info";

export interface ClusterinfoAuth {
  authProvider?: string;
  clientCertificate?: ClusterinfoCertInfo;
  execApiVersion?: string;
  /** @example ["oidc-login","get-token"] */
  execArgs?: string[];
  /** @example "kubectl" */
  execCommand?: string;
  impersonating?: string;
  /**
   * Method is how the panel signs in: client-certificate, token, exec, auth-provider, basic,
   * service-account or none.
   * @example "exec"
   */
  method: string;
  /** @example "eyJh…Qw" */
  tokenPreview?: string;
}

export interface ClusterinfoCPUModelCount {
  /** @example 6 */
  count: number;
  /** @example "AMD Ryzen 7 5700U with Radeon Graphics" */
  model: string;
}

export interface ClusterinfoCertInfo {
  /** @example "CN=kubernetes" */
  issuer: string;
  notAfter: string;
  notBefore: string;
  /** @example "CN=kubernetes" */
  subject: string;
}

export interface ClusterinfoHardware {
  /** @example "M5 Pro 1.03" */
  bios?: string;
  board?: string;
  /** @example 8 */
  cpuCores: number;
  /** @example 4374 */
  cpuMaxMHz: number;
  /** @example "AMD Ryzen 7 5700U with Radeon Graphics" */
  cpuModel: string;
  /** @example 1 */
  cpuSockets: number;
  /** @example 16 */
  cpuThreads: number;
  /** @example 66750640128 */
  memoryBytes: number;
  /** @example "M5 Pro" */
  product?: string;
  /** @example "Version 1.0" */
  productVersion?: string;
  /** @example "GMKtec" */
  vendor?: string;
  /** Virtualized is true when the CPU reports the "hypervisor" flag (VM instead of bare metal). */
  virtualized: boolean;
}

export interface ClusterinfoHealth {
  checkedAt: string;
  checks: ChecksCheck[];
  status: "ok" | "warning" | "error";
}

export interface ClusterinfoIdentity {
  auth: ClusterinfoAuth;
  kubeconfig?: ClusterinfoKubeconfig;
  /**
   * Mode is "kubeconfig" or "in-cluster".
   * @example "kubeconfig"
   */
  mode: string;
  permissions: ClusterinfoPermission[];
  /** @example "linux/amd64" */
  platform: string;
  /** @example "HTTP/1.1" */
  protocol: string;
  /** @example "https://k8s.example.com:6443" */
  server: string;
  serviceAccount?: ClusterinfoServiceAccount;
  subject?: ClusterinfoSubject;
  subjectError?: string;
  tls: ClusterinfoTLS;
  /** @example "v1.36.4" */
  version: string;
}

export interface ClusterinfoKubeconfig {
  /** @example "my-cluster" */
  cluster: string;
  /** @example "my-cluster" */
  context: string;
  /** Contexts lists the names of all contexts in the kubeconfig. */
  contexts: string[];
  /** @example ["/home/user/.kube/config"] */
  files: string[];
  namespace?: string;
  /** @example "oidc-user" */
  user: string;
}

export interface ClusterinfoNode {
  /** @example "amd64" */
  architecture: string;
  /** @example "containerd://2.3.5" */
  containerRuntime: string;
  cpuAllocatableMillis: number;
  /** @example 16000 */
  cpuCapacityMillis: number;
  cpuRequestedMillis: number;
  createdAt: string;
  ephemeralStorageBytes: number;
  hardware?: ClusterinfoHardware;
  hardwareError?: string;
  hardwareProbedAt?: string;
  hardwareProbing: boolean;
  /** @example "192.168.1.41" */
  internalIP: string;
  /** @example "6.18.51-talos" */
  kernelVersion: string;
  /** @example "v1.36.4" */
  kubeletVersion: string;
  memoryAllocatableBytes: number;
  memoryCapacityBytes: number;
  memoryRequestedBytes: number;
  /** @example "node-1" */
  name: string;
  /** @example "Talos (v1.14.1)" */
  osImage: string;
  /** @example 110 */
  podsCapacity: number;
  /** @example 42 */
  podsRunning: number;
  /** @example ["MemoryPressure"] */
  pressure: string[];
  ready: boolean;
  /** @example ["control-plane"] */
  roles: string[];
  /** @example "Ready" */
  status: string;
  taints: string[];
  unschedulable: boolean;
  usage?: ClusterinfoUsage;
}

export interface ClusterinfoNodesResponse {
  nodes: ClusterinfoNode[];
  totals: ClusterinfoTotals;
}

export interface ClusterinfoPermission {
  allowed: boolean;
  /** @example "metrics.k8s.io" */
  group?: string;
  /** @example "Exec into pods" */
  label: string;
  namespace?: string;
  /** @example "pods/exec" */
  resource: string;
  /** @example "create" */
  verb: string;
}

export interface ClusterinfoServiceAccount {
  audiences?: string[];
  /** @example "kubedactyl" */
  name: string;
  /** @example "kubedactyl" */
  namespace: string;
  tokenExpiresAt?: string;
}

export interface ClusterinfoSubject {
  extra?: Record<string, string[]>;
  /** @example ["oidc:kube-admins"] */
  groups: string[];
  uid?: string;
  /** @example "oidc:alice" */
  username: string;
}

export interface ClusterinfoTLS {
  ca?: ClusterinfoCertInfo;
  /**
   * CASource is "kubeconfig", "file", "system" (no CA configured) or "service-account".
   * @example "kubeconfig"
   */
  caSource: string;
  insecure: boolean;
  serverName?: string;
}

export interface ClusterinfoTotals {
  cpuCapacityMillis: number;
  cpuModels: ClusterinfoCPUModelCount[];
  cpuRequestedMillis: number;
  cpuUsedMillis: number;
  memoryCapacityBytes: number;
  memoryRequestedBytes: number;
  memoryUsedBytes: number;
  /** MetricsAvailable is false when metrics-server does not answer. */
  metricsAvailable: boolean;
  nodes: number;
  physicalCores: number;
  podsCapacity: number;
  podsRunning: number;
  readyNodes: number;
}

export interface ClusterinfoUsage {
  /** @example 1250 */
  cpuMillis: number;
  /** @example 12884901888 */
  memoryBytes: number;
}

export interface EggstoreLibraryEgg {
  author: string;
  description: string;
  format: string;
  icon?: string;
  name: string;
  /** Path of the file in the repository. */
  path: string;
  /** Repository is the repository URL as configured (https://<host>/<owner>/<repo>). */
  repository: string;
  tags: string[];
  /** URL of the raw file: installing imports it from there and keeps it as update URL. */
  url: string;
  uuid: string;
}

export interface EggstoreLibraryRepository {
  eggs: EggstoreLibraryEgg[];
  /** Error tells why the repository could not be read (its eggs are then missing). */
  error?: string;
  fetchedAt: string;
  url: string;
}

export interface FilesEntry {
  isDirectory: boolean;
  isSymlink: boolean;
  mode: string;
  modifiedAt: string;
  name: string;
  size: number;
}

export interface FilesJob {
  error?: string;
  finishedAt?: string;
  id: string;
  kind: "pull" | "backup" | "restore" | "compress" | "decompress";
  label: string;
  /** Progress of a running job, once known. */
  progress?: FilesProgress | null;
  startedAt: string;
  /** State is running, done, failed or cancelled. */
  state: "running" | "done" | "failed" | "cancelled";
}

export interface FilesProgress {
  done: number;
  file?: string;
  startedAt: string;
  total: number;
  unit: "files" | "bytes";
}

export interface HttpapiBackup {
  createdAt: string;
  /** @example "backup-2026-09-29_040000.tar.gz" */
  name: string;
  /**
   * Path is the file manager path (download with /files/download?file=…).
   * @example "/.backups/backup-2026-09-29_040000.tar.gz"
   */
  path: string;
  size: number;
}

export interface HttpapiBackupList {
  items: HttpapiBackup[];
}

export interface HttpapiClusterInfo {
  /** @example "my-cluster" */
  context: string;
  /** @example "general-pool" */
  loadBalancerPool: string;
  /** @example "kubedactyl" */
  namespace: string;
  /** @example "https://k8s.example.com:6443" */
  server: string;
  /**
   * StorageClass and LoadBalancerPool are the defaults of the panel settings.
   * @example "longhorn"
   */
  storageClass: string;
  /** @example "v1.36.4" */
  version: string;
}

export interface HttpapiCommandRequest {
  /** @example "say Hello" */
  command: string;
}

export interface HttpapiCreateBackupRequest {
  /**
   * Label is appended to the archive name.
   * @example "before-update"
   */
  label?: string;
}

export interface HttpapiCreateFolderRequest {
  /** @example "plugins" */
  name: string;
  /** @example "/" */
  root?: string;
}

export interface HttpapiCreateServerRequest {
  /** IPv6 also asks for an IPv6 address. Only with a dual stack cluster. */
  ipv6?: boolean;
  /** @example 2000 */
  cpuMillis?: number;
  /** @example 10240 */
  diskMiB: number;
  /** @example "Survival" */
  displayName: string;
  /** @example "paper" */
  egg: string;
  environment?: Record<string, string>;
  /** ExternalTrafficPolicy of the service. Empty: Local, the server sees the players' IPs. */
  externalTrafficPolicy?: "Local" | "Cluster";
  /** @example "ghcr.io/pelican-eggs/yolks:java_21" */
  image?: string;
  /**
   * LoadBalancerIP fixes the address: one IP of the pool, or one per IP family separated by a comma. Optional.
   * @example "192.168.1.70"
   */
  loadBalancerIP?: string;
  /**
   * LoadBalancerPool the address comes from. Empty: the panel default.
   * @example "general-pool"
   */
  loadBalancerPool?: string;
  /** @example 4096 */
  memoryMiB: number;
  /**
   * Owner is the username the server belongs to. Empty: the calling admin.
   * @example "alice"
   */
  owner?: string;
  /** @example [25565] */
  ports: number[];
  /** ServiceType ClusterIP publishes the server only inside the cluster. Only when the settings allow it. */
  serviceType?: "LoadBalancer" | "ClusterIP";
  /** SkipInstall creates the server without running the install script. */
  skipInstall?: boolean;
  /**
   * StartOnCompletion starts the server once the installation is finished.
   * @example true
   */
  startOnCompletion?: boolean;
  startup?: string;
  /** StartupName picks one of the egg's startup commands. Empty: the egg's default. */
  startupName?: string;
  /**
   * StorageClass of the data volume. Empty: the panel default.
   * @example "longhorn"
   */
  storageClass?: string;
}

export interface HttpapiDecompressFileRequest {
  /** @example "world.zip" */
  file: string;
  /** @example "/" */
  root?: string;
}

export interface HttpapiEggList {
  items: V1Alpha1Egg[];
}

export interface HttpapiFileList {
  /** @example "/" */
  directory: string;
  items: FilesEntry[];
}

export interface HttpapiFilesRequest {
  /** @example ["world","logs"] */
  files: string[];
  /** @example "/" */
  root?: string;
}

export interface HttpapiFilesSession {
  error?: string;
  /**
   * IdleTimeoutSeconds is how long the container stays after the last file operation (seconds).
   * @example 60
   */
  idleTimeoutSeconds: number;
  /** Message explains a Starting state (e.g. "ContainerCreating"). */
  message?: string;
  ready: boolean;
  /**
   * StartingSeconds is how long a starting container exists (seconds).
   * @example 12
   */
  startingSeconds?: number;
  /**
   * State is Stopped, Starting, Ready or Stopping.
   * @example "Starting"
   */
  state: "Stopped" | "Starting" | "Ready" | "Stopping";
  /**
   * StopsInSeconds is how long a ready container stays without further file operations
   * (reading the session does not count as one).
   * @example 42
   */
  stopsInSeconds?: number;
}

export interface HttpapiGameServerList {
  items: V1Alpha1GameServer[];
}

export interface HttpapiImportURLRequest {
  /** AutoUpdate turns the hourly update from the URL on (an egg imported again keeps it on). */
  autoUpdate?: boolean;
  /** @example "https://raw.githubusercontent.com/pelican-eggs/minecraft/main/java/paper/egg-paper.json" */
  url: string;
}

export interface HttpapiJobList {
  items: FilesJob[];
}

export interface HttpapiLibraryEgg {
  egg: EggstoreLibraryEgg;
  spec: V1Alpha1EggSpec;
}

export interface HttpapiLibraryList {
  repositories: EggstoreLibraryRepository[];
}

export interface HttpapiLibraryRepositoryCheck {
  eggs: number;
  /** Error tells why the repository could not be read. */
  error?: string;
  /** URL is the normalized repository URL. */
  url: string;
}

export interface HttpapiMigrateRequest {
  /**
   * StartOnCompletion starts the server once the migration has finished (not after a failure or cancel).
   * @example true
   */
  startOnCompletion?: boolean;
  /** @example "longhorn" */
  storageClass: string;
}

export interface HttpapiPoolList {
  /**
   * IPv6Missing says why servers get no IPv6 address even from a pool with an IPv6 block
   * ("" when they can or it is unknown).
   * @example "No IPv6 service CIDR · IPv6 off in Cilium"
   */
  ipv6Missing?: string;
  /** Error is set when the pools cannot be read (e.g. Cilium LB IPAM is not installed). */
  error?: string;
  items: AppsettingsPool[];
}

export interface HttpapiPowerRequest {
  /** @example "start" */
  signal: "start" | "stop" | "restart" | "kill";
}

export interface HttpapiPullFileRequest {
  /** @example "/plugins" */
  directory?: string;
  /** Filename defaults to the last path segment of the URL. */
  filename?: string;
  /** @example "https://example.com/plugin.jar" */
  url: string;
}

export interface HttpapiRenameFileRequest {
  /** @example "old.txt" */
  from: string;
  /** @example "/" */
  root?: string;
  /** @example "new.txt" */
  to: string;
}

export interface HttpapiScheduleList {
  /** Generation of the server spec the list came from. */
  generation: number;
  items: HttpapiScheduleView[];
  /**
   * TimeZone the cron expressions are evaluated in.
   * @example "Europe/Berlin"
   */
  timeZone: string;
}

export interface HttpapiScheduleView {
  /**
   * Cron is a five-field cron expression ("0 4 * * *") or a descriptor like "@daily",
   * evaluated in the panel's time zone. Either Cron or Event is set.
   * +optional
   */
  cron?: string;
  /** Enabled schedules run automatically; disabled ones can still be run by hand. */
  enabled: boolean;
  /**
   * Event runs the schedule when the server was marked as running ("started") or before it
   * is stopped or restarted ("stopping"; the stop waits until the tasks are done).
   * +optional
   * +kubebuilder:validation:Enum=started;stopping
   */
  event?: "started" | "stopping";
  lastResult?: string;
  lastRunAt?: string;
  /**
   * Name identifies the schedule within the server.
   * +kubebuilder:validation:MinLength=1
   * +kubebuilder:validation:MaxLength=50
   */
  name: string;
  nextRunAt?: string;
  /**
   * OnlyWhenOnline skips the run when the server is not running.
   * +optional
   */
  onlyWhenOnline?: boolean;
  running: boolean;
  /**
   * +kubebuilder:validation:MinItems=1
   * +kubebuilder:validation:MaxItems=10
   */
  tasks: V1Alpha1ScheduleTask[];
}

export interface HttpapiServerDiagnostics {
  checkedAt: string;
  checks: ChecksCheck[];
}

export interface HttpapiServerStats {
  /**
   * CPUMillis is the current CPU usage (1000 = one core); null when unknown.
   * @example 350
   */
  cpuMillis?: number | null;
  /**
   * DiskBytes is the space used on the data volume; null when unknown.
   * @example 524288000
   */
  diskBytes?: number | null;
  /**
   * MemoryBytes is the current memory usage; null when unknown.
   * @example 1073741824
   */
  memoryBytes?: number | null;
  /** @example "Running" */
  phase: V1Alpha1Phase;
  /**
   * UptimeSeconds since the game pod was started.
   * @example 3600
   */
  uptimeSeconds: number;
}

export interface HttpapiStorageClassList {
  items: AppsettingsStorageClass[];
}

export interface HttpapiSuspendRequest {
  suspended: boolean;
}

export interface HttpapiTransferRequest {
  /** @example "alice" */
  owner: string;
}

export interface HttpapiUpdateSchedulesRequest {
  /** Send the generation of the list to reject concurrent edits. */
  generation?: number;
  items: V1Alpha1Schedule[];
}

export interface HttpapiUpdateServerRequest {
  /** IPv6 also asks for an IPv6 address. Only with a dual stack cluster. Admins only. */
  ipv6?: boolean;
  cpuMillis?: number;
  crashRestart?: boolean;
  diskMiB?: number;
  displayName?: string;
  environment?: Record<string, string>;
  /** ExternalTrafficPolicy of the service. Admins only. */
  externalTrafficPolicy?: "Local" | "Cluster";
  /** Generation of the server spec the form was based on. Status updates do not change it. */
  generation?: number;
  image?: string;
  /** LoadBalancerIP fixes the address: one IP, or one per IP family separated by a comma. */
  loadBalancerIP?: string;
  /**
   * LoadBalancerPool moves the server to another enabled pool (its address changes).
   * Users may change it; a fixed IP is cleared unless a new one is given.
   */
  loadBalancerPool?: string;
  memoryMiB?: number;
  ports?: number[];
  /**
   * ServiceType ClusterIP publishes the server only inside the cluster (when the settings allow
   * it; a fixed IP is cleared), LoadBalancer gives it an address of its pool again. Users may change it.
   */
  serviceType?: "LoadBalancer" | "ClusterIP";
  /** SharedWith replaces the subusers of the owner who see the server. Owners may change it. */
  sharedWith?: V1Alpha1ServerShare[];
  startup?: string;
  /** StartupName picks one of the egg's startup commands. Empty: the egg's default. Owners may change it. */
  startupName?: string;
  stopTimeoutSeconds?: number;
}

export interface HttpserverHealthResponse {
  /** @example "ok" */
  status: string;
}

export interface HttpserverInfoResponse {
  /** @example "production" */
  mode: "development" | "production";
  /** @example "My Panel" */
  name: string;
  /** @example "0.1.0" */
  version: string;
}

export interface KubeRate {
  /** @example 10 */
  limit: number;
  /** @example 2.4 */
  rate: number;
}

export interface SelfupgradeJob {
  finishedAt?: string;
  from: string;
  /** Log holds the last lines of the job output (for failed jobs). */
  log?: string;
  name: string;
  startedAt: string;
  /**
   * State is running, succeeded or failed.
   * @example "running"
   */
  state: "running" | "succeeded" | "failed";
  version: string;
}

export interface SpeedtestCurrent {
  mbps: number;
  node: string;
  step: "latency" | "down" | "up";
  target: "cluster" | "internet";
}

export interface SpeedtestNodeResult {
  cluster: SpeedtestOutcome;
  internet: SpeedtestOutcome;
  node: string;
  /** Peer is the node it measured to; empty: no other node to measure to. */
  peer?: string;
}

export interface SpeedtestOutcome {
  error?: string;
  result?: SpeedtestResult | null;
}

export interface SpeedtestResult {
  /** @example 941.2 */
  downloadMbps: number;
  /** @example 0.1 */
  jitterMs: number;
  /** @example 0.4 */
  latencyMs: number;
  /** @example 612.8 */
  uploadMbps: number;
}

export interface SpeedtestRun {
  /** Browser is what the browser that started the run measured against the panel; empty: it measured nothing. */
  browser?: SpeedtestResult | null;
  /** Current is the link measured now; empty between links. */
  current?: SpeedtestCurrent | null;
  /** Error ends the run before every node measured. */
  error?: string;
  nodes: SpeedtestNodeResult[];
  running: boolean;
  /** Server is the internet server of the run (settings speedtestServer). */
  server: string;
  startedAt?: string | null;
}

export interface V1Alpha1ConfigFile {
  /** File is the path relative to the server root (/home/container). */
  file: string;
  /**
   * Parser is the format of the file; "file" replaces whole lines that start with Match.
   * +kubebuilder:validation:Enum=file;yaml;yml;properties;ini;json;xml
   */
  parser: string;
  replace?: V1Alpha1ConfigReplace[];
}

export interface V1Alpha1ConfigReplace {
  /**
   * IfValue only replaces when the current value equals it; a "regex:" prefix
   * turns it into a regular expression replacement on the current value.
   * +optional
   */
  ifValue?: string;
  /** Match is the key (or line prefix for the "file" parser) to look for. */
  match: string;
  /** ReplaceWith is the new value; placeholders like {{server.build.default.port}} are supported. */
  replaceWith: string;
  /**
   * ValueType is the JSON type of the value in the egg (string, number or boolean).
   * +kubebuilder:validation:Enum=string;number;boolean
   * +optional
   */
  valueType?: string;
}

export interface V1Alpha1DockerImage {
  image: string;
  name: string;
}

export interface V1Alpha1Egg {
  /**
   * APIVersion defines the versioned schema of this representation of an object.
   * Servers should convert recognized schemas to the latest internal value, and
   * may reject unrecognized values.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#resources
   * +optional
   */
  apiVersion?: string;
  /**
   * Kind is a string value representing the REST resource this object represents.
   * Servers may infer this from the endpoint the client submits requests to.
   * Cannot be updated.
   * In CamelCase.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#types-kinds
   * +optional
   */
  kind?: string;
  metadata?: V1ObjectMeta;
  spec: V1Alpha1EggSpec;
  /** +optional */
  status?: V1Alpha1EggStatus;
}

export interface V1Alpha1EggSource {
  /**
   * AutoUpdate downloads the update URL every hour and replaces the egg when the file changed
   * (changes made in the panel are replaced, like "Update from URL" does).
   * +optional
   */
  autoUpdate?: boolean;
  /**
   * EditedAt is set when the egg was changed in the panel after its import.
   * +optional
   */
  editedAt?: string;
  /**
   * ExportedAt is the exported_at of the imported file: when its panel exported the egg.
   * +optional
   */
  exportedAt?: string;
  /** Format of the imported file, e.g. PTDL_v2 or PLCN_v3. */
  format?: string;
  importedAt?: string;
  /** ImportedFrom is the URL the egg was fetched from, if any. */
  importedFrom?: string;
  /** UpdateURL is the egg file that "Update from URL" and AutoUpdate download. Empty: no updates from a URL. */
  updateUrl?: string;
  /**
   * UUID identifies the egg across panels (Pelican overwrites an egg with the same UUID on import).
   * +optional
   */
  uuid?: string;
}

export interface V1Alpha1EggSpec {
  author?: string;
  configFiles?: V1Alpha1ConfigFile[];
  description?: string;
  displayName: string;
  dockerImages: V1Alpha1DockerImage[];
  features?: string[];
  fileDenylist?: string[];
  /** Icon is an optional data URI (Pelican eggs). */
  icon?: string;
  install?: V1Alpha1InstallScript;
  source?: V1Alpha1EggSource;
  /** Startup is the default startup command (with {{VAR}} placeholders): the first of StartupCommands. */
  startup: string;
  /**
   * StartupCommands are the startup commands owners pick from per server; the first is the default.
   * Empty on eggs saved before it existed: then Startup is the only one.
   * +optional
   */
  startupCommands?: V1Alpha1StartupCommand[];
  /**
   * StartupDone lists console output snippets that mark the server as running.
   * A "regex:" prefix makes an entry a regular expression.
   */
  startupDone?: string[];
  /** Stop is the stop command; a leading "^" means a signal (^C = SIGINT, ^^C = SIGKILL). */
  stop?: string;
  stripAnsi?: boolean;
  /**
   * Tags group eggs (Pelican).
   * +optional
   */
  tags?: string[];
  variables?: V1Alpha1EggVariable[];
}

export interface V1Alpha1EggStatus {
  /**
   * UpdateCheckedAt is the last automatic check of the update URL.
   * +optional
   */
  updateCheckedAt?: string;
  /**
   * UpdateError is the problem of the last automatic check ("" when it worked).
   * +optional
   */
  updateError?: string;
  /**
   * UpdatedAt is when the last automatic check found a newer file and applied it.
   * +optional
   */
  updatedAt?: string;
}

export interface V1Alpha1EggVariable {
  defaultValue?: string;
  description?: string;
  envVariable: string;
  fieldType?: string;
  name: string;
  /** Rules are Laravel style validation rules, e.g. "required|string|max:20". */
  rules?: string;
  userEditable?: boolean;
  userViewable?: boolean;
}

export interface V1Alpha1GameServer {
  /**
   * APIVersion defines the versioned schema of this representation of an object.
   * Servers should convert recognized schemas to the latest internal value, and
   * may reject unrecognized values.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#resources
   * +optional
   */
  apiVersion?: string;
  /**
   * Kind is a string value representing the REST resource this object represents.
   * Servers may infer this from the endpoint the client submits requests to.
   * Cannot be updated.
   * In CamelCase.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#types-kinds
   * +optional
   */
  kind?: string;
  metadata?: V1ObjectMeta;
  spec: V1Alpha1GameServerSpec;
  status?: V1Alpha1GameServerStatus;
}

export interface V1Alpha1GameServerSpec {
  /**
   * IPv6 gives the server an address of each IP family the cluster has (PreferDualStack). Only with
   * a dual stack cluster and a pool with an IPv6 block. Admins only.
   * +optional
   */
  ipv6?: boolean;
  /**
   * CrashRestart restarts the server after a crash (not twice within 60 seconds).
   * +kubebuilder:default=true
   */
  crashRestart?: boolean;
  /** DisplayName is the name shown in the panel. Empty: uses the object name. */
  displayName?: string;
  /** EggRef is the name of the Egg in the panel namespace. */
  eggRef: string;
  /**
   * Environment holds the values of the egg variables. Missing ones use the egg's defaults.
   * +optional
   */
  environment?: Record<string, string>;
  /**
   * ExternalTrafficPolicy of the server's service. Empty: uses Local. Admins only.
   * +optional
   */
  externalTrafficPolicy?: V1Alpha1TrafficPolicy;
  /** Image is the runtime image (one of the egg's docker images or a custom one). */
  image: string;
  /**
   * InstallRevision reinstalls the server whenever it differs from status.installedRevision.
   * +kubebuilder:default=1
   */
  installRevision?: number;
  /**
   * LoadBalancerIP fixes the server's addresses: one IP, or one per IP family separated by a comma,
   * from the load balancer pool. Empty: the pool picks.
   * +optional
   */
  loadBalancerIP?: string;
  /**
   * LoadBalancerPool is the Cilium LB IPAM pool the address comes from. The service gets the labels
   * of the pool's service selector.
   * +optional
   */
  loadBalancerPool?: string;
  /**
   * Ports are published as TCP and UDP. The first one is the primary port (SERVER_PORT).
   * +kubebuilder:validation:MinItems=1
   */
  ports: number[];
  resources: V1Alpha1Resources;
  /**
   * Schedules run tasks at fixed times or events of the server.
   * +optional
   * +listType=map
   * +listMapKey=name
   * +kubebuilder:validation:MaxItems=20
   */
  schedules?: V1Alpha1Schedule[];
  /**
   * ServiceType publishes the server through a load balancer or only inside the cluster (ClusterIP).
   * Empty: LoadBalancer. A ClusterIP server keeps its pool for when it gets a load balancer again.
   * +optional
   */
  serviceType?: V1Alpha1ServiceType;
  /**
   * SharedWith are the subusers of the owner who may see the server. Files, backups and settings stay
   * with the owner.
   * +optional
   * +listType=map
   * +listMapKey=user
   * +kubebuilder:validation:MaxItems=100
   */
  sharedWith?: V1Alpha1ServerShare[];
  /**
   * SkipInstall creates the server without running the egg's install script.
   * +optional
   */
  skipInstall?: boolean;
  /**
   * Startup replaces the egg's startup command. Empty: uses StartupName.
   * +optional
   */
  startup?: string;
  /**
   * StartupName picks one of the egg's startup commands by name. Empty or unknown: uses the egg's
   * default. Ignored when Startup is set.
   * +optional
   */
  startupName?: string;
  /**
   * State is the power state the server should be in.
   * +kubebuilder:default=Stopped
   */
  state?: V1Alpha1PowerState;
  /**
   * StopTimeoutSeconds is how long the server may take to stop after the stop command before it
   * is killed (seconds).
   * +kubebuilder:default=600
   */
  stopTimeoutSeconds?: number;
  /**
   * StorageClass of the server's volume. Changing it moves the files to a new volume of that class
   * (status.migration); the server is locked meanwhile. Admins only.
   * +optional
   */
  storageClass?: string;
  /**
   * Suspended stops the server and locks it for its owner. Admins only.
   * +optional
   */
  suspended?: boolean;
}

export interface V1Alpha1GameServerStatus {
  /**
   * Address is the external IP assigned by the load balancer (the first of Addresses), or the
   * service's DNS name inside the cluster (<service>.<namespace>.svc) for a ClusterIP server.
   */
  address?: string;
  /**
   * Addresses are all external IPs assigned by the load balancer (one per IP family).
   * +optional
   */
  addresses?: string[];
  diskMeasuredAt?: string;
  /**
   * DiskUsedBytes is the last measured size of the server files (bytes). It is measured only
   * while the files pod runs, which happens on demand.
   */
  diskUsedBytes?: number;
  /** InstallExitCode is the exit code of the last install script run. */
  installExitCode?: number;
  /** InstalledRevision is the last completed install revision. */
  installedRevision?: number;
  /** LastCrashAt is the time of the last detected crash. */
  lastCrashAt?: string;
  /** LastExitCode is the exit code of the last terminated game process. */
  lastExitCode?: number;
  message?: string;
  /**
   * Migration is the running or last failed storage migration.
   * +optional
   */
  migration?: V1Alpha1StorageMigration;
  observedGeneration?: number;
  phase?: V1Alpha1Phase;
  /** PodUID identifies the current game pod. */
  podUID?: string;
  /**
   * RestartRequired is set while the running game pod was created with other runtime
   * settings (image, startup, variables, memory, CPU, ports, the egg's config files) than now.
   */
  restartRequired?: boolean;
  /**
   * Schedules holds the last run of every schedule.
   * +optional
   * +listType=map
   * +listMapKey=name
   */
  schedules?: V1Alpha1ScheduleStatus[];
  /** StartedAt is when the current game pod was created. */
  startedAt?: string;
  /** StopRequestedAt is set when a graceful stop was sent to the current pod. */
  stopRequestedAt?: string;
  /**
   * StopTasksStartedAt is set while the "stopping" schedules of the current pod run; the
   * stop is sent when they are done.
   * +optional
   */
  stopTasksStartedAt?: string;
  /**
   * StorageClass of the bound volume. While spec.storageClass differs, the server is migrating.
   * +optional
   */
  storageClass?: string;
}

export interface V1Alpha1InstallScript {
  container?: string;
  entrypoint?: string;
  script?: string;
}

export interface V1Alpha1InviteShare {
  /** +kubebuilder:default=view */
  access: V1Alpha1ShareAccess;
  /** Server is the name of the server. */
  server: string;
}

export interface V1Alpha1OIDCIdentity {
  issuer: string;
  subject: string;
}

export interface V1Alpha1OIDCSettings {
  /**
   * Members of AdminGroup sign in as administrators, members of the user group (userGroup) as users; nobody
   * else may sign in.
   * +optional
   */
  adminGroup?: string;
  /**
   * ClientID is the client of the panel at the identity provider; its secret is kept in a Secret.
   * +optional
   */
  clientId?: string;
  /**
   * Enabled shows the single sign-on button on the sign-in page.
   * +optional
   */
  enabled?: boolean;
  /**
   * GroupsClaim holds the groups of the user. Empty: groups.
   * +optional
   */
  groupsClaim?: string;
  /**
   * IssuerURL is the issuer of the identity provider (its discovery document is at
   * <issuerUrl>/.well-known/openid-configuration).
   * +optional
   */
  issuerUrl?: string;
  /**
   * KeepPasswords keeps the password of an existing account when it is linked to the identity
   * provider; otherwise the account then signs in only through the identity provider.
   * +optional
   */
  keepPasswords?: boolean;
  /**
   * LinkByUsername links an existing account that is not linked yet to the user of the identity
   * provider with the same username (to bootstrap). Off: such a sign-in is refused, so nobody
   * can take over an account by choosing its name at the identity provider.
   * +optional
   */
  linkByUsername?: boolean;
  /**
   * Name is shown on the sign-in button: "Sign in with <name>".
   * +optional
   * +kubebuilder:validation:MaxLength=40
   */
  name?: string;
  /**
   * RedirectURL is the callback of the panel registered at the identity provider
   * (https://<panel>/api/auth/oidc/callback). It is not taken from the request: a forged Host
   * header must not send the code elsewhere.
   * +optional
   */
  redirectUrl?: string;
  /** +optional */
  userGroup?: string;
  /**
   * UsernameClaim holds the panel username. Empty: preferred_username.
   * +optional
   */
  usernameClaim?: string;
}

export type V1Alpha1Phase =
  | "Pending"
  | "Installing"
  | "InstallFailed"
  | "Offline"
  | "Starting"
  | "Running"
  | "Stopping";

export type V1Alpha1PowerState = "Running" | "Stopped";

export interface V1Alpha1Resources {
  /**
   * CPUMillis limits the CPU of the server (millicores, 1000 = one core). 0 = unlimited.
   * +optional
   */
  cpuMillis?: number;
  /**
   * DiskMiB is the size of the server's volume (MiB).
   * +kubebuilder:validation:Minimum=256
   */
  diskMiB: number;
  /**
   * MemoryMiB is the memory of the server (MiB), also passed to it as SERVER_MEMORY.
   * +kubebuilder:validation:Minimum=64
   */
  memoryMiB: number;
}

export interface V1Alpha1Schedule {
  /**
   * Cron is a five-field cron expression ("0 4 * * *") or a descriptor like "@daily",
   * evaluated in the panel's time zone. Either Cron or Event is set.
   * +optional
   */
  cron?: string;
  /** Enabled schedules run automatically; disabled ones can still be run by hand. */
  enabled: boolean;
  /**
   * Event runs the schedule when the server was marked as running ("started") or before it
   * is stopped or restarted ("stopping"; the stop waits until the tasks are done).
   * +optional
   * +kubebuilder:validation:Enum=started;stopping
   */
  event?: "started" | "stopping";
  /**
   * Name identifies the schedule within the server.
   * +kubebuilder:validation:MinLength=1
   * +kubebuilder:validation:MaxLength=50
   */
  name: string;
  /**
   * OnlyWhenOnline skips the run when the server is not running.
   * +optional
   */
  onlyWhenOnline?: boolean;
  /**
   * +kubebuilder:validation:MinItems=1
   * +kubebuilder:validation:MaxItems=10
   */
  tasks: V1Alpha1ScheduleTask[];
}

export interface V1Alpha1ScheduleStatus {
  /** LastResult is "ok", "skipped: <reason>" or "failed: <reason>". */
  lastResult?: string;
  lastRunAt?: string;
  name: string;
}

export interface V1Alpha1ScheduleTask {
  /**
   * Action is a console command, a power action or a backup.
   * +kubebuilder:validation:Enum=command;start;stop;restart;kill;backup
   */
  action: "command" | "start" | "stop" | "restart" | "kill" | "backup";
  /**
   * DelaySeconds waits before this task, counted from the end of the previous one (seconds).
   * +optional
   * +kubebuilder:validation:Minimum=0
   * +kubebuilder:validation:Maximum=900
   */
  delaySeconds?: number;
  /**
   * Payload is the console command (action "command") or the backup label (action "backup").
   * +optional
   * +kubebuilder:validation:MaxLength=500
   */
  payload?: string;
}

export interface V1Alpha1ServerShare {
  /** +kubebuilder:default=view */
  access: V1Alpha1ShareAccess;
  /** User is the username of a subuser of the server's owner. */
  user: string;
}

export type V1Alpha1ServiceType = "LoadBalancer" | "ClusterIP";

export type V1Alpha1ShareAccess = "view" | "control";

export interface V1Alpha1StartupCommand {
  command: string;
  name: string;
}

export interface V1Alpha1StorageMigration {
  /**
   * Done is the number of files copied so far, Total the number of all files.
   * +optional
   */
  done?: number;
  /**
   * Error tells why the migration failed. The server stays on its old volume.
   * +optional
   */
  error?: string;
  /** From is the storage class the server moves away from, To the one it moves to. */
  from: string;
  /** +optional */
  previousVolume?: string;
  startedAt: string;
  /**
   * Step is Preparing (stopping the server, creating the new volume), Copying, Switching (binding
   * the server to the new volume) or Failed.
   * +kubebuilder:validation:Enum=Preparing;Copying;Switching;Failed
   */
  step: "Preparing" | "Copying" | "Switching" | "Failed";
  to: string;
  /** +optional */
  total?: number;
  /**
   * Volume is the new persistent volume, PreviousVolume the old one (both set when switching).
   * +optional
   */
  volume?: string;
}

export type V1Alpha1TrafficPolicy = "Local" | "Cluster";

export type V1Alpha1UserRole = "admin" | "user";

export type V1FieldsV1 = object;

export interface V1ManagedFieldsEntry {
  /**
   * FieldsV1 holds the first JSON version format as described in the "FieldsV1" type.
   * +optional
   */
  fieldsV1?: V1FieldsV1;
  /**
   * APIVersion defines the version of this resource that this field set
   * applies to. The format is "group/version" just like the top-level
   * APIVersion field. It is necessary to track the version of a field
   * set because it cannot be automatically converted.
   */
  apiVersion?: string;
  /**
   * FieldsType is the discriminator for the different fields format and version.
   * There is currently only one possible value: "FieldsV1"
   */
  fieldsType?: string;
  /** Manager is an identifier of the workflow managing these fields. */
  manager?: string;
  /**
   * Operation is the type of operation which lead to this ManagedFieldsEntry being created.
   * The only valid values for this field are 'Apply' and 'Update'.
   * +k8s:alpha(since: "1.37")=+k8s:required
   */
  operation?: V1ManagedFieldsOperationType;
  /**
   * Subresource is the name of the subresource used to update that object, or
   * empty string if the object was updated through the main resource. The
   * value of this field is used to distinguish between managers, even if they
   * share the same name. For example, a status update will be distinct from a
   * regular update using the same manager name.
   * Note that the APIVersion field is not related to the Subresource field and
   * it always corresponds to the version of the main resource.
   */
  subresource?: string;
  /**
   * Time is the timestamp of when the ManagedFields entry was added. The
   * timestamp will also be updated if a field is added, the manager
   * changes any of the owned fields value or removes a field. The
   * timestamp does not update when a field is removed from the entry
   * because another manager took it over.
   * +optional
   */
  time?: string;
}

export type V1ManagedFieldsOperationType = "Apply" | "Update";

export interface V1ObjectMeta {
  /**
   * Annotations is an unstructured key value map stored with a resource that may be
   * set by external tools to store and retrieve arbitrary metadata. They are not
   * queryable and should be preserved when modifying objects.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/annotations
   * +optional
   */
  annotations?: Record<string, string>;
  /**
   * CreationTimestamp is a timestamp representing the server time when this object was
   * created. It is not guaranteed to be set in happens-before order across separate operations.
   * Clients may not set this value. It is represented in RFC3339 form and is in UTC.
   *
   * Populated by the system.
   * Read-only.
   * Null for lists.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#metadata
   * +optional
   * +k8s:alpha(since: "1.37")=+k8s:immutable
   */
  creationTimestamp?: string;
  /**
   * Number of seconds allowed for this object to gracefully terminate before
   * it will be removed from the system. Only set when deletionTimestamp is also set.
   * May only be shortened.
   * Read-only.
   * +optional
   * +k8s:alpha(since: "1.37")=+k8s:optional
   * +k8s:alpha(since: "1.37")=+k8s:immutable
   */
  deletionGracePeriodSeconds?: number;
  /**
   * DeletionTimestamp is RFC 3339 date and time at which this resource will be deleted. This
   * field is set by the server when a graceful deletion is requested by the user, and is not
   * directly settable by a client. The resource is expected to be deleted (no longer visible
   * from resource lists, and not reachable by name) after the time in this field, once the
   * finalizers list is empty. As long as the finalizers list contains items, deletion is blocked.
   * Once the deletionTimestamp is set, this value may not be unset or be set further into the
   * future, although it may be shortened or the resource may be deleted prior to this time.
   * For example, a user may request that a pod is deleted in 30 seconds. The Kubelet will react
   * by sending a graceful termination signal to the containers in the pod. After that 30 seconds,
   * the Kubelet will send a hard termination signal (SIGKILL) to the container and after cleanup,
   * remove the pod from the API. In the presence of network partitions, this object may still
   * exist after this timestamp, until an administrator or automated process can determine the
   * resource is fully terminated.
   * If not set, graceful deletion of the object has not been requested.
   *
   * Populated by the system when a graceful deletion is requested.
   * Read-only.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#metadata
   * +optional
   * +k8s:alpha(since: "1.37")=+k8s:optional
   * +k8s:alpha(since: "1.37")=+k8s:immutable
   */
  deletionTimestamp?: string;
  /**
   * Must be empty before the object is deleted from the registry. Each entry
   * is an identifier for the responsible component that will remove the entry
   * from the list. If the deletionTimestamp of the object is non-nil, entries
   * in this list can only be removed.
   * Finalizers may be processed and removed in any order.  Order is NOT enforced
   * because it introduces significant risk of stuck finalizers.
   * finalizers is a shared field, any actor with permission can reorder it.
   * If the finalizer list is processed in order, then this can lead to a situation
   * in which the component responsible for the first finalizer in the list is
   * waiting for a signal (field value, external system, or other) produced by a
   * component responsible for a finalizer later in the list, resulting in a deadlock.
   * Without enforced ordering finalizers are free to order amongst themselves and
   * are not vulnerable to ordering changes in the list.
   * +optional
   * +patchStrategy=merge
   * +listType=set
   */
  finalizers?: string[];
  /**
   * GenerateName is an optional prefix, used by the server, to generate a unique
   * name ONLY IF the Name field has not been provided.
   * If this field is used, the name returned to the client will be different
   * than the name passed. This value will also be combined with a unique suffix.
   * The provided value has the same validation rules as the Name field,
   * and may be truncated by the length of the suffix required to make the value
   * unique on the server.
   *
   * If this field is specified and the generated name exists, the server will return a 409.
   *
   * Applied only if Name is not specified.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#idempotency
   * +optional
   */
  generateName?: string;
  /**
   * A sequence number representing a specific generation of the desired state.
   * Populated by the system. Read-only.
   * +optional
   * +k8s:alpha(since: "1.37")=+k8s:optional
   * +k8s:alpha(since: "1.37")=+k8s:minimum=0
   */
  generation?: number;
  /**
   * Map of string keys and values that can be used to organize and categorize
   * (scope and select) objects. May match selectors of replication controllers
   * and services.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels
   * +optional
   */
  labels?: Record<string, string>;
  /**
   * ManagedFields maps workflow-id and version to the set of fields
   * that are managed by that workflow. This is mostly for internal
   * housekeeping, and users typically shouldn't need to set or
   * understand this field. A workflow can be the user's name, a
   * controller's name, or the name of a specific apply path like
   * "ci-cd". The set of fields is always in the version that the
   * workflow used when modifying the object.
   *
   * +optional
   * +listType=atomic
   * +k8s:alpha(since: "1.37")=+k8s:optional
   */
  managedFields?: V1ManagedFieldsEntry[];
  /**
   * Name must be unique within a namespace. Is required when creating resources, although
   * some resources may allow a client to request the generation of an appropriate name
   * automatically. Name is primarily intended for creation idempotence and configuration
   * definition.
   * Cannot be updated.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/names#names
   * +optional
   */
  name?: string;
  /**
   * Namespace defines the space within which each name must be unique. An empty namespace is
   * equivalent to the "default" namespace, but "default" is the canonical representation.
   * Not all objects are required to be scoped to a namespace - the value of this field for
   * those objects will be empty.
   *
   * Must be a DNS_LABEL.
   * Cannot be updated.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces
   * +optional
   */
  namespace?: string;
  /**
   * List of objects depended by this object. If ALL objects in the list have
   * been deleted, this object will be garbage collected. If this object is managed by a controller,
   * then an entry in this list will point to this controller, with the controller field set to true.
   * There cannot be more than one managing controller.
   * +optional
   * +patchMergeKey=uid
   * +patchStrategy=merge
   * +listType=map
   * +listMapKey=uid
   * +k8s:alpha(since:"1.37")=+k8s:optional
   */
  ownerReferences?: V1OwnerReference[];
  /**
   * An opaque value that represents the internal version of this object that can
   * be used by clients to determine when objects have changed. May be used for optimistic
   * concurrency, change detection, and the watch operation on a resource or set of resources.
   * Clients must treat these values as opaque and passed unmodified back to the server.
   * They may only be valid for a particular resource or set of resources.
   *
   * Populated by the system.
   * Read-only.
   * Value must be treated as opaque by clients and .
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#concurrency-control-and-consistency
   * +optional
   */
  resourceVersion?: string;
  /**
   * Deprecated: selfLink is a legacy read-only field that is no longer populated by the system.
   * +optional
   */
  selfLink?: string;
  /**
   * UID is the unique in time and space value for this object. It is typically generated by
   * the server on successful creation of a resource and is not allowed to change on PUT
   * operations.
   *
   * Populated by the system.
   * Read-only.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/names#uids
   * +optional
   * +k8s:alpha(since: "1.37")=+k8s:optional
   * +k8s:alpha(since: "1.37")=+k8s:immutable
   */
  uid?: string;
}

export interface V1OwnerReference {
  /**
   * API version of the referent.
   * +k8s:alpha(since:"1.37")=+k8s:required
   */
  apiVersion: string;
  /**
   * If true, AND if the owner has the "foregroundDeletion" finalizer, then
   * the owner cannot be deleted from the key-value store until this
   * reference is removed.
   * See https://kubernetes.io/docs/concepts/architecture/garbage-collection/#foreground-deletion
   * for how the garbage collector interacts with this field and enforces the foreground deletion.
   * Defaults to false.
   * To set this field, a user needs "delete" permission of the owner,
   * otherwise 422 (Unprocessable Entity) will be returned.
   * +optional
   */
  blockOwnerDeletion?: boolean;
  /**
   * If true, this reference points to the managing controller.
   * +optional
   */
  controller?: boolean;
  /**
   * Kind of the referent.
   * More info: https://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#types-kinds
   * +k8s:alpha(since:"1.37")=+k8s:required
   */
  kind: string;
  /**
   * Name of the referent.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/names#names
   * +k8s:alpha(since:"1.37")=+k8s:required
   */
  name: string;
  /**
   * UID of the referent.
   * More info: https://kubernetes.io/docs/concepts/overview/working-with-objects/names#uids
   * +k8s:alpha(since:"1.37")=+k8s:required
   */
  uid: string;
}
