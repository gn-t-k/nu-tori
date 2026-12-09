public enum AppleSignInResult: Equatable, Sendable {
    case authorized(AppleSignInCredential)
    case cancelled
    case failed
}
