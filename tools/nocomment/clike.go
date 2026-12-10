package main

import "unicode"

type lexerRules struct {
	lineComments     bool
	templateLiterals bool
	regexLiterals    bool
}

var scriptRules = lexerRules{lineComments: true, templateLiterals: true, regexLiterals: true}

var cssRules = lexerRules{}

var keywordsBeforeRegex = map[string]bool{
	"return": true, "typeof": true, "case": true, "do": true, "else": true, "in": true,
	"of": true, "new": true, "delete": true, "void": true, "throw": true, "yield": true,
	"await": true, "instanceof": true,
}

type cLikeLexer struct {
	source        []rune
	rules         lexerRules
	position      int
	line          int
	braceDepth    int
	templateDepth []int
	lastToken     string
	found         []int
}

func newCLikeLexer(source []byte, rules lexerRules) *cLikeLexer {
	return &cLikeLexer{source: []rune(string(source)), rules: rules, line: 1}
}

func (l *cLikeLexer) commentLines() []int {
	l.skipShebang()
	for l.position < len(l.source) {
		l.step()
	}
	return l.found
}

func (l *cLikeLexer) skipShebang() {
	if l.rules.lineComments && l.startsWith("#!") {
		l.skipUntilNewline()
	}
}

func (l *cLikeLexer) current() rune {
	return l.source[l.position]
}

func (l *cLikeLexer) peek(offset int) rune {
	index := l.position + offset
	if index >= len(l.source) {
		return 0
	}
	return l.source[index]
}

func (l *cLikeLexer) startsWith(prefix string) bool {
	for offset, r := range []rune(prefix) {
		if l.peek(offset) != r {
			return false
		}
	}
	return true
}

func (l *cLikeLexer) advance() {
	if l.current() == '\n' {
		l.line++
	}
	l.position++
}

func (l *cLikeLexer) step() {
	r := l.current()
	switch {
	case l.startsWith("/*"):
		l.found = append(l.found, l.line)
		l.skipBlockComment()
	case l.rules.lineComments && l.startsWith("//"):
		l.found = append(l.found, l.line)
		l.skipUntilNewline()
	case r == '"' || r == '\'':
		l.skipQuoted(r)
		l.lastToken = "literal"
	case r == '`' && l.rules.templateLiterals:
		l.advance()
		l.scanTemplate()
		l.lastToken = "literal"
	case r == '/' && l.rules.regexLiterals && l.regexAllowed():
		l.skipRegex()
		l.lastToken = "literal"
	case r == '{':
		l.braceDepth++
		l.advance()
		l.lastToken = "{"
	case r == '}':
		l.closeBrace()
	case isIdentifierRune(r):
		l.lastToken = l.readWord()
	case unicode.IsSpace(r):
		l.advance()
	default:
		l.lastToken = string(r)
		l.advance()
	}
}

func (l *cLikeLexer) closeBrace() {
	l.advance()
	depthCount := len(l.templateDepth)
	if depthCount > 0 && l.templateDepth[depthCount-1] == l.braceDepth {
		l.templateDepth = l.templateDepth[:depthCount-1]
		l.scanTemplate()
		l.lastToken = "literal"
		return
	}
	l.braceDepth--
	l.lastToken = "}"
}

func (l *cLikeLexer) scanTemplate() {
	for l.position < len(l.source) {
		switch {
		case l.current() == '\\':
			l.advance()
			if l.position < len(l.source) {
				l.advance()
			}
		case l.current() == '`':
			l.advance()
			return
		case l.startsWith("${"):
			l.advance()
			l.advance()
			l.templateDepth = append(l.templateDepth, l.braceDepth)
			l.lastToken = "{"
			return
		default:
			l.advance()
		}
	}
}

func (l *cLikeLexer) regexAllowed() bool {
	if l.lastToken == "" {
		return true
	}
	if keywordsBeforeRegex[l.lastToken] {
		return true
	}
	last := []rune(l.lastToken)[0]
	if l.lastToken == "literal" || isIdentifierRune(last) {
		return false
	}
	return l.lastToken != ")" && l.lastToken != "]" && l.lastToken != "}"
}

func (l *cLikeLexer) skipRegex() {
	l.advance()
	inClass := false
	for l.position < len(l.source) && l.current() != '\n' {
		r := l.current()
		l.advance()
		switch {
		case r == '\\':
			if l.position < len(l.source) {
				l.advance()
			}
		case r == '[':
			inClass = true
		case r == ']':
			inClass = false
		case r == '/' && !inClass:
			return
		}
	}
}

func (l *cLikeLexer) skipQuoted(quote rune) {
	l.advance()
	for l.position < len(l.source) {
		r := l.current()
		l.advance()
		if r == '\\' && l.position < len(l.source) {
			l.advance()
			continue
		}
		if r == quote || r == '\n' {
			return
		}
	}
}

func (l *cLikeLexer) skipBlockComment() {
	l.advance()
	l.advance()
	for l.position < len(l.source) && !l.startsWith("*/") {
		l.advance()
	}
	if l.position < len(l.source) {
		l.advance()
		l.advance()
	}
}

func (l *cLikeLexer) skipUntilNewline() {
	for l.position < len(l.source) && l.current() != '\n' {
		l.advance()
	}
}

func (l *cLikeLexer) readWord() string {
	start := l.position
	for l.position < len(l.source) && isIdentifierRune(l.current()) {
		l.advance()
	}
	return string(l.source[start:l.position])
}

func isIdentifierRune(r rune) bool {
	return r == '_' || r == '$' || unicode.IsLetter(r) || unicode.IsDigit(r)
}
