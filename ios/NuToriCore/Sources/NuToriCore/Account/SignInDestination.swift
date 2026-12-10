public enum SignInDestination: Sendable, Equatable {
    case signIn(Prompt)
    case loadingTimeline
    case timeline

    public enum Prompt: Sendable, Equatable {
        case introduction
        case signInAgain(hasPendingWrites: Bool)
    }
}
