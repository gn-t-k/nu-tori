public enum ComposerRow: Equatable, Sendable {
    case subscriptionRequired
    case usualDishes([UsualDishCandidate])
    case hidden

    public init(
        for draft: ComposerDraft, fieldFocused: Bool, awaitsPhoto: Bool,
        usualDishes candidates: [UsualDishCandidate], filter: UsualDishFilter,
        requiresSubscription: Bool
    ) {
        guard !requiresSubscription else {
            self = .subscriptionRequired
            return
        }
        if fieldFocused, !awaitsPhoto, !draft.hasPhotos, draft.canAttachUsualDish {
            let shown = filter.shown(candidates, typed: draft.text.text)
                .filter { !draft.isAttached($0) }
            if !shown.isEmpty {
                self = .usualDishes(shown)
                return
            }
        }
        self = .hidden
    }
}
