import NuToriCore
import SwiftUI

extension View {
    func mealEstimationHaptics(for meals: [MealCard]) -> some View {
        let progress = MealEstimationProgress(meals: meals)
        return
            haptic(.mealEstimated, trigger: progress) { old, new in
                new.hasEstimated(since: old)
            }
            .haptic(.mealEstimationFailed, trigger: progress) { old, new in
                new.hasFailed(since: old)
            }
            .haptic(.mealHadNoDishes, trigger: progress) { old, new in
                new.hasFoundNoDishes(since: old)
            }
    }
}
