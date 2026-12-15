export {accountExtensions, type AccountWithDelinquency, type GetAccountWithDelinquencyOptions} from '../platform/account.js'
export {addOnAttachmentExtensions} from '../platform/add-on-attachment/index.js'
export {addOnExtensions} from '../platform/add-on/index.js'
export {
  type AddCollaboratorOptions,
  type AdminCollaborator,
  appCollaboratorExtensions,
  type AppCollaboratorOptions,
  type BeforeRemove,
  normalizePermissions,
  NotATeamAppError,
  type RemoveSelfOptions,
} from '../platform/app-collaborator/index.js'
export {
  appExtensions, type AppInfo, type DiffAppsOptions, type DiffRow, getOwner, isTeamOwned, type PipelineCouplingDetail,
} from '../platform/app/index.js'
export {
  addBuildpack,
  type AddBuildpackOptions,
  BuildpackAlreadySetError,
  type BuildpackConfigVarWarning,
  buildpackExtensions,
  BuildpackIndexOutOfRangeError,
  type BuildpackListOptions,
  BuildpackNotFoundError,
  BuildpackNoUsableUrlError,
  clearBuildpacks,
  type ClearBuildpacksOptions,
  type ClearBuildpacksResult,
  listBuildpacks,
  removeBuildpack,
  type RemoveBuildpackOptions,
  type RemoveBuildpackResult,
  setBuildpack,
  type SetBuildpackOptions,
} from '../platform/buildpack/index.js'
export {
  containerExtensions,
  type DockerReleasesBatchUpdateOpts,
  NotAContainerAppError,
  type ReleaseDockerImagesResult,
  type RemoveProcessTypesOpts,
} from '../platform/container/index.js'
export {
  type DelinquencyResource, type DelinquencySchedule, formatDelinquencyWarning,
} from '../platform/delinquency.js'
// dnsRecordType and withDnsRecordType load tldts, so they're exported from
// resources/platform/domain only; see domain/extensions.ts.
export {DomainsClearError} from '../platform/domain/clear-custom-domains.js'
export type {DnsRecordType, DomainWithDnsRecordType} from '../platform/domain/dns-record-type.js'
export {domainExtensions} from '../platform/domain/extensions.js'
export type {CreateAndWaitOptions, DomainOptions, WaitForReadyOptions} from '../platform/domain/types.js'
export {
  DynoCrashedError,
  type DynoExtended,
  type DynoExtendedFields,
  dynoExtensions,
  DynoNotReadyError,
  type DynoState,
  enableExec,
  exchangeExecCredentials,
  type ExchangeExecCredentialsOptions,
  type ExecCredentials,
  type ExecOptions,
  type ExecPrereqs,
  execPrereqs,
  type ExecReservation,
  execStatus,
  type ExecStatusOptions,
  listExtended,
  type ListExtendedOptions,
  restartForExec,
  type RestartForExecOptions,
  runDyno,
  type RunDynoOptions,
  waitForInfo,
  type WaitForInfoOptions,
  waitForRelease,
  type WaitForReleaseOptions,
  type WaitForReleaseProgress,
  type WaitForReleaseResult,
} from '../platform/dyno/index.js'
export {
  type BeforeExperimentalFeatureMutation,
  disableExperimentalFeature,
  enableExperimentalFeature,
  experimentalFeatureExtensions,
  type ExperimentalFeatureMutationResult,
  ExperimentalFeatureNotFoundError,
  type ExperimentalFeatureScope,
  infoExperimentalFeature,
  type InfoExperimentalFeatureOptions,
  listExperimentalFeatures,
  type ListExperimentalFeaturesOptions,
  type ListExperimentalFeaturesResult,
  type ResolvedExperimentalFeature,
  resolveExperimentalFeature,
  type ResolveExperimentalFeatureOptions,
  type UpdateExperimentalFeatureOptions,
} from '../platform/experimental-feature/index.js'
export {keyExtensions, type KeyOptions} from '../platform/key/index.js'
export {
  type AttachmentAttachedEvent,
  type AttachmentDetachedEvent,
  type AttachmentUpdatedEvent,
  type HerokuLogEvent,
  logSessionExtensions,
  parseHerokuLogLine,
  type ProvisioningCompletedEvent,
  type ScaledToEntry,
  type ScaledToEvent,
  type StartingProcessEvent,
  type StateChangedEvent,
} from '../platform/log-session/index.js'
export {CouplingNotFoundError, removeByApp, type RemoveByAppOptions} from '../platform/pipeline-coupling/remove-by-app.js'
export {pipelineCouplingExtensions} from '../platform/pipeline/coupling.js'
export {pipelineExtensions} from '../platform/pipeline/index.js'
export {pipelinePromotionExtensions} from '../platform/pipeline/promotion.js'
export {type ResolveRepoNameOptions, reviewAppConfigExtensions} from '../platform/review-app-config/index.js'
export {privateToShield, shieldToPrivate} from '../platform/shield.js'
export {
  CertificateDomainsMismatchError,
  CertificateDomainsRequiredError,
  CertificateParseError,
  createAndAssociate,
  type CreateAndAssociateOptions,
  type SniCertificate,
  SniEndpointAmbiguousError,
  SniEndpointAssociationError,
  type SniEndpointDeleteByAppOptions,
  sniEndpointExtensions,
  type SniEndpointInfoByAppOptions,
  SniEndpointNotFoundError,
  type SniEndpointSelector,
  type SniEndpointUpdateByAppOptions,
  type SniEndpointWithDomainHostnames,
} from '../platform/sni-endpoint/index.js'
export {
  spaceExtensions,
  SpaceNotAllocatedError,
  SpaceNotReadyError,
  type SpaceOptions,
  type SpaceWithNat,
  waitForAllocated,
  type WaitForAllocatedOptions,
} from '../platform/space/index.js'
export {type JoinSelfOptions, teamAppExtensions} from '../platform/team-app/index.js'
export {
  type AddOrInviteOptions,
  type AddOrInviteResult,
  type BeforeMutation,
  type ListWithInvitationsOptions,
  teamMemberExtensions,
  type TeamMemberWithStatus,
} from '../platform/team-member/index.js'
export {type GetTeamWithDelinquencyOptions, teamExtensions, type TeamWithDelinquency} from '../platform/team.js'
export {telemetryDrainExtensions, type TelemetryDrainOptions, type TelemetryDrainTarget} from '../platform/telemetry-drain/index.js'
export {
  testRunExtensions, TestRunNotReadyError, type TestRunStatus, waitForState, type WaitForStateOptions,
} from '../platform/test-run/index.js'
export {
  vpnConnectionExtensions,
  VpnConnectionFailedError,
  VpnConnectionNotReadyError,
  type VpnConnectionOptions,
  waitForActive,
  type WaitForActiveOptions,
} from '../platform/vpn-connection/index.js'
