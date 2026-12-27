public enum ComposerRow: Equatable, Sendable {
    case subscriptionRequired
    case usualDishes([UsualDishCandidate])
    case presets
    case hidden

    public init(
        for draft: ComposerDraft, fieldFocused: Bool, capture: ComposerDraftKeeper.Capture,
        usualDishes candidates: [UsualDishCandidate], filter: UsualDishFilter,
        requiresSubscription: Bool
    ) {
        guard !requiresSubscription else {
            self = .subscriptionRequired
            return
        }
        if fieldFocused, !capture.awaitsPhoto, !draft.hasPhotos, draft.canAttachUsualDish {
            let shown = filter.shown(candidates, typed: draft.text.text)
                .filter { !draft.isAttached($0) }
            if !shown.isEmpty {
                self = .usualDishes(shown)
                return
            }
        }
        self = draft.showsPresets ? .presets : .hidden
    }
}

extension ComposerDraftKeeper.Capture {
    fileprivate var awaitsPhoto: Bool {
        switch self {
        case .taking, .reviewing: true
        case .live, .failed: false
        }
    }
}
