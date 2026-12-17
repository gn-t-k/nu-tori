#if DEBUG
    import UIKit

    extension MealActions {
        static var noop: MealActions {
            noop(loadPhoto: { _, photoId in UIImage.sampleMealPhoto(for: photoId) })
        }

        static var noopWithoutPhotos: MealActions {
            noop(loadPhoto: { _, _ in nil })
        }

        private static func noop(
            loadPhoto: @escaping (_ mealId: UUID, _ photoId: UUID) async -> UIImage?
        ) -> MealActions {
            MealActions(
                prepareCamera: { .noCamera },
                photoSelection: .picker,
                loadPhoto: loadPhoto
            )
        }
    }
#endif
