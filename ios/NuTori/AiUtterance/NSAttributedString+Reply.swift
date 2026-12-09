import NuToriCore
import UIKit

extension NSAttributedString {
    static func reply(_ text: ReplyText) -> NSAttributedString {
        let font = UIFont.preferredFont(forTextStyle: .body)
        let boldFont = font.fontDescriptor.withSymbolicTraits(.traitBold).map {
            UIFont(descriptor: $0, size: 0)
        }
        // SwiftUI の VStack と HStack の標準の間隔
        let spacing: CGFloat = 8
        let result = NSMutableAttributedString()
        for (index, line) in text.lines.enumerated() {
            let style = NSMutableParagraphStyle()
            style.paragraphSpacing = spacing
            var runs = line.runs
            if let marker = line.marker {
                let indent =
                    (marker as NSString).size(withAttributes: [.font: font]).width + spacing
                style.tabStops = [NSTextTab(textAlignment: .natural, location: indent)]
                style.headIndent = indent
                runs.insert(.plain(marker + "\t"), at: 0)
            }
            let lineText = NSMutableAttributedString()
            for run in runs {
                let runFont =
                    switch run {
                    case .plain: font
                    case .bold: boldFont ?? font
                    }
                lineText.append(
                    NSAttributedString(
                        string: run.text,
                        attributes: [
                            .font: runFont, .foregroundColor: UIColor.label, .paragraphStyle: style,
                        ]))
            }
            let lastBreak = (lineText.string as NSString).range(of: "\n", options: .backwards)
            if lastBreak.location != NSNotFound {
                let tight = NSMutableParagraphStyle()
                tight.setParagraphStyle(style)
                tight.paragraphSpacing = 0
                lineText.addAttribute(
                    .paragraphStyle, value: tight,
                    range: NSRange(location: 0, length: lastBreak.location + 1))
            }
            if index < text.lines.count - 1 {
                lineText.append(
                    NSAttributedString(
                        string: "\n", attributes: [.font: font, .paragraphStyle: style]))
            }
            result.append(lineText)
        }
        return result
    }
}
