/**
 * OCPP 1.6 Protocol Types
 * Based on OCPP 1.6-J Specification
 */

// ============================================================================
// Message Type IDs (OCPP-J RPC Framework)
// ============================================================================

export enum MessageType {
  CALL = 2,
  CALLRESULT = 3,
  CALLERROR = 4,
}

export type CallMessage = [
  MessageType.CALL,
  string, // messageId
  string, // action
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Record<string, any> // payload
];

export type CallResultMessage = [
  MessageType.CALLRESULT,
  string, // messageId
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Record<string, any> // payload
];

export type CallErrorMessage = [
  MessageType.CALLERROR,
  string, // messageId
  string, // errorCode
  string, // errorDescription
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Record<string, any> // errorDetails
];

export type OcppMessage = CallMessage | CallResultMessage | CallErrorMessage;

// ============================================================================
// Error Codes
// ============================================================================

export enum ErrorCode {
  NotImplemented = 'NotImplemented',
  NotSupported = 'NotSupported',
  InternalError = 'InternalError',
  ProtocolError = 'ProtocolError',
  SecurityError = 'SecurityError',
  FormationViolation = 'FormationViolation',
  PropertyConstraintViolation = 'PropertyConstraintViolation',
  OccurenceConstraintViolation = 'OccurenceConstraintViolation',
  TypeConstraintViolation = 'TypeConstraintViolation',
  GenericError = 'GenericError',
}

// ============================================================================
// Charge Point Status
// ============================================================================

export enum ChargePointStatus {
  Available = 'Available',
  Preparing = 'Preparing',
  Charging = 'Charging',
  SuspendedEVSE = 'SuspendedEVSE',
  SuspendedEV = 'SuspendedEV',
  Finishing = 'Finishing',
  Reserved = 'Reserved',
  Unavailable = 'Unavailable',
  Faulted = 'Faulted',
}

// ============================================================================
// Registration Status
// ============================================================================

export enum RegistrationStatus {
  Accepted = 'Accepted',
  Pending = 'Pending',
  Rejected = 'Rejected',
}

// ============================================================================
// Authorization Status
// ============================================================================

export enum AuthorizationStatus {
  Accepted = 'Accepted',
  Blocked = 'Blocked',
  Expired = 'Expired',
  Invalid = 'Invalid',
  ConcurrentTx = 'ConcurrentTx',
}

// ============================================================================
// Measurand Types
// ============================================================================

export enum Measurand {
  EnergyActiveImportRegister = 'Energy.Active.Import.Register',
  EnergyReactiveImportRegister = 'Energy.Reactive.Import.Register',
  EnergyActiveExportRegister = 'Energy.Active.Export.Register',
  EnergyReactiveExportRegister = 'Energy.Reactive.Export.Register',
  PowerActiveImport = 'Power.Active.Import',
  PowerReactiveImport = 'Power.Reactive.Import',
  CurrentImport = 'Current.Import',
  CurrentOffered = 'Current.Offered',
  Voltage = 'Voltage',
  Temperature = 'Temperature',
  SoC = 'SoC',
  Frequency = 'Frequency',
  PowerFactor = 'Power.Factor',
}

// ============================================================================
// Message Payloads - Client to Server
// ============================================================================

export interface BootNotificationRequest {
  chargePointVendor: string;
  chargePointModel: string;
  chargePointSerialNumber?: string;
  chargeBoxSerialNumber?: string;
  firmwareVersion?: string;
  iccid?: string;
  imsi?: string;
  meterType?: string;
  meterSerialNumber?: string;
}

export interface BootNotificationResponse {
  status: RegistrationStatus;
  currentTime: string;
  interval: number;
}

export interface HeartbeatRequest {
  // Empty payload
}

export interface HeartbeatResponse {
  currentTime: string;
}

export interface AuthorizeRequest {
  idTag: string;
}

export interface IdTagInfo {
  status: AuthorizationStatus;
  expiryDate?: string;
  parentIdTag?: string;
}

export interface AuthorizeResponse {
  idTagInfo: IdTagInfo;
}

export interface StartTransactionRequest {
  connectorId: number;
  idTag: string;
  meterStart: number;
  timestamp: string;
  reservationId?: number;
}

export interface StartTransactionResponse {
  idTagInfo: IdTagInfo;
  transactionId: number;
}

export interface StopTransactionRequest {
  transactionId: number;
  meterStop: number;
  timestamp: string;
  reason?: string;
  idTag?: string;
  transactionData?: MeterValue[];
}

export interface StopTransactionResponse {
  idTagInfo?: IdTagInfo;
}

export interface StatusNotificationRequest {
  connectorId: number;
  errorCode: string;
  status: ChargePointStatus;
  info?: string;
  timestamp?: string;
  vendorId?: string;
  vendorErrorCode?: string;
}

export interface StatusNotificationResponse {
  // Empty payload
}

export interface MeterValue {
  timestamp: string;
  sampledValue: SampledValue[];
}

export interface SampledValue {
  value: string;
  context?: string;
  format?: string;
  measurand?: Measurand;
  phase?: string;
  location?: string;
  unit?: string;
}

export interface MeterValuesRequest {
  connectorId: number;
  transactionId?: number;
  meterValue: MeterValue[];
}

export interface MeterValuesResponse {
  // Empty payload
}

// ============================================================================
// Message Payloads - Server to Client
// ============================================================================

export interface RemoteStartTransactionRequest {
  idTag: string;
  connectorId?: number;
  chargingProfile?: ChargingProfile;
}

export interface RemoteStartTransactionResponse {
  status: 'Accepted' | 'Rejected';
}

export interface RemoteStopTransactionRequest {
  transactionId: number;
}

export interface RemoteStopTransactionResponse {
  status: 'Accepted' | 'Rejected';
}

export interface ResetRequest {
  type: 'Hard' | 'Soft';
}

export interface ResetResponse {
  status: 'Accepted' | 'Rejected';
}

export interface UnlockConnectorRequest {
  connectorId: number;
}

export interface UnlockConnectorResponse {
  status: 'Unlocked' | 'UnlockFailed' | 'NotSupported';
}

export interface ChangeConfigurationRequest {
  key: string;
  value: string;
}

export interface ChangeConfigurationResponse {
  status: 'Accepted' | 'Rejected' | 'RebootRequired' | 'NotSupported';
}

export interface GetConfigurationRequest {
  key?: string[];
}

export interface KeyValue {
  key: string;
  readonly: boolean;
  value?: string;
}

export interface GetConfigurationResponse {
  configurationKey?: KeyValue[];
  unknownKey?: string[];
}

export interface ClearCacheRequest {
  // Empty payload
}

export interface ClearCacheResponse {
  status: 'Accepted' | 'Rejected';
}

export interface ChangeAvailabilityRequest {
  connectorId: number;
  type: 'Inoperative' | 'Operative';
}

export interface ChangeAvailabilityResponse {
  status: 'Accepted' | 'Rejected' | 'Scheduled';
}

// ============================================================================
// Charging Profile Types
// ============================================================================

export interface ChargingProfile {
  chargingProfileId: number;
  transactionId?: number;
  stackLevel: number;
  chargingProfilePurpose: string;
  chargingProfileKind: string;
  recurrencyKind?: string;
  validFrom?: string;
  validTo?: string;
  chargingSchedule: ChargingSchedule;
}

export interface ChargingSchedule {
  duration?: number;
  startSchedule?: string;
  chargingRateUnit: string;
  chargingSchedulePeriod: ChargingSchedulePeriod[];
  minChargingRate?: number;
}

export interface ChargingSchedulePeriod {
  startPeriod: number;
  limit: number;
  numberPhases?: number;
}

// ============================================================================
// Connection Options
// ============================================================================

export interface ConnectionOptions {
  url: string;
  chargePointId: string;
  protocols?: string[];
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
  pingInterval?: number;
}

// ============================================================================
// Charge Point Configuration
// ============================================================================

export interface ChargePointConfig {
  chargePointId: string;
  chargePointVendor: string;
  chargePointModel: string;
  chargePointSerialNumber?: string;
  chargeBoxSerialNumber?: string;
  firmwareVersion?: string;
  iccid?: string;
  imsi?: string;
  meterType?: string;
  meterSerialNumber?: string;
  numberOfConnectors: number;
  configurationKeys?: Record<string, string>;
}

