public enum AppStorePurchaseAttempt: Sendable, Equatable {
    case purchased(AppStoreTransaction)
    case cancelled
    case pending
}
