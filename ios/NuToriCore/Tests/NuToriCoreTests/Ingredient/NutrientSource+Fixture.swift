import Foundation
import NuToriCore

extension NutrientSource {
    static func shopPublished(checkedAt: Date = Date(timeIntervalSince1970: 1_797_692_400)) -> Self
    {
        .shopPublished(
            basisGrams: 1,
            publication: ShopPublication(
                shop: "見本の牛丼店", tableURL: URL(filePath: "/nutrition"), checkedAt: checkedAt))
    }
}
