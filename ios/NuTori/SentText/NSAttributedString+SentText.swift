import UIKit

extension NSAttributedString {
    static func sentText(_ body: String) -> NSAttributedString {
        NSAttributedString(
            string: body,
            attributes: [
                .font: UIFont.preferredFont(forTextStyle: .body), .foregroundColor: UIColor.white,
            ])
    }
}
