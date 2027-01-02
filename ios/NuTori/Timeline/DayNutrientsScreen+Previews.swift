#if DEBUG
    import NuToriCore
    import SwiftUI

    #Preview {
        NavigationStack {
            DayNutrientsScreen(
                day: .sampleToday,
                food: EatenSheet.Sample.twoWeeks.snapshot.timeline!.days.last!.food)
        }
    }
#endif
