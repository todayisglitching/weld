import ts from "typescript"
import path from "node:path"
import { symbol, type Realm } from "./realms.ts"
import { packages, sdkFile } from "./project.ts"
import { panelPropMap } from "../ui/prop-metadata.ts"
import { failUi, type analyzeUi } from "./ui-analysis.ts"
import type { sdkSemantics } from "./sdk-semantics.ts"

export function uiLowering(
  checker: ts.TypeChecker,
  restriction: ReturnType<typeof sdkSemantics>["restriction"],
  colorCall: ReturnType<typeof analyzeUi>["colorCall"],
) {
  const multiArgSetters = new Set(
    Object.values(panelPropMap)
      .filter((spec) => (spec.arity ?? 1) > 1)
      .map((spec) => spec.name),
  )
  function panelInstanceType(expr: ts.Expression): ts.Type | undefined {
    const sym = symbol(checker, expr)
    if (sym) {
      const declared = checker.getDeclaredTypeOfSymbol(sym)
      if (declared && !(declared.flags & ts.TypeFlags.Any)) return declared
    }
    const type = checker.getTypeAtLocation(expr)
    const signature = type.getConstructSignatures()[0]
    return signature?.getReturnType()
  }
  function panelPropSpec(type: ts.Type | undefined, key: string) {
    if (!type) return undefined
    const prop = type.getProperty(key) ?? checker.getApparentType(type).getProperty(key)
    return prop ? restriction(prop).prop : undefined
  }
  function panelPropLines(
    panelVar: string,
    type: ts.Type | undefined,
    props: ts.ObjectLiteralExpression | undefined,
    f: ts.SourceFile,
  ) {
    const lines: string[] = []
    if (!props) return lines
    for (const prop of props.properties) {
      if (!ts.isPropertyAssignment(prop) || !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)))
        failUi(
          prop,
          "E-PANEL-PROPS-DYNAMIC",
          "Panel props must be literal key/value pairs with no spread or computed keys",
        )
      const key = prop.name.text
      const spec = panelPropSpec(type, key)
      if (!spec) failUi(prop, "E-PANEL-PROPS-DYNAMIC", "Unknown panel property " + JSON.stringify(key))
      const value = prop.initializer
      if (spec.kind === "callback") {
        lines.push(panelVar + "." + spec.text + " = " + value.getText(f))
        continue
      }
      if (multiArgSetters.has(spec.text)) {
        if (!ts.isArrayLiteralExpression(value))
          failUi(
            value,
            "E-UI-ARG-LITERAL",
            "Panel property " + JSON.stringify(key) + " expects a literal tuple for " + spec.text,
          )
        const arity = spec.text === "SetSize" || spec.text === "SetPos" ? 2 : 4
        if (value.elements.length !== arity || value.elements.some((e) => ts.isSpreadElement(e)))
          failUi(
            value,
            "E-UI-ARG-LITERAL",
            "Panel property " +
              JSON.stringify(key) +
              " expects " +
              arity +
              " literal values for " +
              spec.text,
          )
        lines.push(
          panelVar + "." + spec.text + "(" + value.elements.map((e) => e.getText(f)).join(", ") + ")",
        )
      } else {
        lines.push(panelVar + "." + spec.text + "(" + value.getText(f) + ")")
      }
    }
    return lines
  }
  function vguiCreateCall(n: ts.CallExpression) {
    if (!ts.isPropertyAccessExpression(n.expression)) return false
    const s = symbol(checker, n.expression)
    const nativeFile = path.join(packages, "core/native.d.ts")
    return (
      s?.declarations?.some(
        (d) =>
          path.resolve(d.getSourceFile().fileName) === nativeFile &&
          ts.isFunctionDeclaration(d) &&
          d.name?.text === "Create" &&
          d.parent &&
          ts.isModuleBlock(d.parent) &&
          d.parent.parent &&
          ts.isModuleDeclaration(d.parent.parent) &&
          d.parent.parent.name.getText() === "vgui",
      ) ?? false
    )
  }
  function panelCallKind(n: ts.CallExpression): "add" | "create" | "open" | undefined {
    if (!ts.isPropertyAccessExpression(n.expression)) return undefined
    const s = symbol(checker, n.expression)
    if (!s || !s.valueDeclaration || !sdkFile(s.valueDeclaration.getSourceFile().fileName, "ui"))
      return undefined
    return s.name === "add" || s.name === "create" || s.name === "open" ? s.name : undefined
  }

  function forFile(f: ts.SourceFile, internal: boolean) {
    // Literal rgb/rgba calls are compile-time constants. They are hoisted to
    // one module-level const after imports and call sites reference it.
    const hoistedColors = new Map<string, string>()
    const usedIdentifiers = new Set<string>()
    let colorIndex = 0
    if (!internal) {
      const collect = (n: ts.Node) => {
        if (ts.isIdentifier(n)) usedIdentifiers.add(n.text)
        ts.forEachChild(n, collect)
      }
      collect(f)
    }
    function hoistColor(n: ts.CallExpression): string | undefined {
      if (internal) return undefined
      const info = colorCall(n)
      if (!info || !info.info.literal) return undefined
      const text = n.getText(f)
      let name = hoistedColors.get(text)
      if (!name) {
        do {
          name = "__weld_color_" + colorIndex++
        } while (usedIdentifiers.has(name))
        usedIdentifiers.add(name)
        hoistedColors.set(text, name)
      }
      return name
    }
    let panelIndex = 0
    function lowerPanelCall(n: ts.CallExpression, kind: "add" | "create" | "open", side: Realm): string {
      if (side !== "client") failUi(n, "E-UI-REALM", "Panel calls require a client-realm context")
      const args = n.arguments
      const typeArg = args[0]
      if (!typeArg) failUi(n, "E-UI-ARG-LITERAL", "Expected a panel class argument")
      const instanceType = panelInstanceType(typeArg)
      if (!instanceType) failUi(typeArg, "E-UI-ARG-LITERAL", "Expected a panel class argument")
      const typeExprText = typeArg.getText(f)
      let props: ts.ObjectLiteralExpression | undefined
      let parentText: string | undefined
      if (kind === "add") {
        if (args.length > 2)
          failUi(
            args[2],
            "E-PANEL-PROPS-DYNAMIC",
            "Panel add expects only a class and an optional literal props object",
          )
        const propsArg = args[1]
        if (propsArg) {
          if (!ts.isObjectLiteralExpression(propsArg))
            failUi(propsArg, "E-PANEL-PROPS-DYNAMIC", "Panel add props must be an inline object literal")
          props = propsArg
        }
        parentText = ts.isPropertyAccessExpression(n.expression)
          ? n.expression.expression.getText(f)
          : "undefined"
      } else {
        if (args.length > 3)
          failUi(args[3], "E-UI-ARG-LITERAL", "Ui." + kind + " accepts at most three arguments")
        const propsArg = args[1]
        if (propsArg && propsArg.kind !== ts.SyntaxKind.UndefinedKeyword) {
          if (!ts.isObjectLiteralExpression(propsArg))
            failUi(
              propsArg,
              "E-PANEL-PROPS-DYNAMIC",
              "Ui." + kind + " props must be an inline object literal",
            )
          props = propsArg
        }
        parentText = args[2]?.getText(f)
      }
      const receiver = ts.isPropertyAccessExpression(n.expression) ? n.expression.expression.getText(f) : "Ui"
      const idx = panelIndex++
      const typeVar = "__weld_panel_type_" + idx
      const panelVar = "__weld_panel_" + idx
      const parentVar = "__weld_parent_" + idx
      const propsLines = panelPropLines(panelVar, instanceType, props, f).map((l) => l + ";")
      const lines: string[] = ["(() => {", "const " + typeVar + " = " + typeExprText + ";"]
      if (kind === "add") {
        lines.push(
          "const " +
            panelVar +
            " = vgui.Create((" +
            typeVar +
            " as any).__weldPanelName, " +
            parentText +
            ") as unknown as InstanceType<typeof " +
            typeVar +
            ">;",
        )
        lines.push(...propsLines)
        lines.push("return " + panelVar + ";")
      } else if (kind === "create") {
        lines.push("const " + parentVar + " = " + (parentText ?? "undefined") + ";")
        lines.push(
          "const " +
            panelVar +
            " = vgui.Create((" +
            typeVar +
            " as any).__weldPanelName, " +
            parentVar +
            ") as unknown as InstanceType<typeof " +
            typeVar +
            ">;",
        )
        lines.push(...propsLines)
        lines.push("return " + receiver + ".__track(" + panelVar + ", " + parentVar + ");")
      } else {
        lines.push("const " + parentVar + " = " + (parentText ?? "undefined") + ";")
        lines.push("return " + receiver + ".__open(" + typeVar + ", " + parentVar + ", () => {")
        lines.push(
          "const " +
            panelVar +
            " = vgui.Create((" +
            typeVar +
            " as any).__weldPanelName, " +
            parentVar +
            ") as unknown as InstanceType<typeof " +
            typeVar +
            ">;",
        )
        lines.push(...propsLines)
        lines.push("return " + panelVar + ";")
        lines.push("});")
      }
      lines.push("})()")
      return lines.join("\n")
    }

    return { hoistColor, lowerPanelCall, hoistedColors }
  }
  return { forFile, multiArgSetters, panelCallKind, vguiCreateCall }
}
