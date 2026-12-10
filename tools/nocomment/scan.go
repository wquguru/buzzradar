package main

import (
	"go/scanner"
	"go/token"
	"path/filepath"
	"strings"
)

type Finding struct {
	Path string
	Line int
}

type language int

const (
	unsupported language = iota
	goLang
	scriptLang
	cssLang
	sqlLang
)

const goDirectivePrefix = "//go:"

var languageByExtension = map[string]language{
	".go":  goLang,
	".ts":  scriptLang,
	".tsx": scriptLang,
	".js":  scriptLang,
	".jsx": scriptLang,
	".mjs": scriptLang,
	".cjs": scriptLang,
	".css": cssLang,
	".sql": sqlLang,
}

var ignoredPathSegments = []string{"node_modules/", ".next/", "vendor/", "dist/", "build/"}

var ignoredFileNames = map[string]bool{"next-env.d.ts": true}

func languageOf(path string) language {
	return languageByExtension[strings.ToLower(filepath.Ext(path))]
}

func isIgnoredPath(path string) bool {
	slashed := filepath.ToSlash(path)
	if ignoredFileNames[filepath.Base(slashed)] {
		return true
	}
	for _, segment := range ignoredPathSegments {
		if strings.HasPrefix(slashed, segment) || strings.Contains(slashed, "/"+segment) {
			return true
		}
	}
	return false
}

func isGeneratedGo(source []byte) bool {
	for line := range strings.SplitSeq(string(source), "\n") {
		trimmed := strings.TrimSpace(line)
		if strings.HasPrefix(trimmed, "// Code generated ") && strings.HasSuffix(trimmed, " DO NOT EDIT.") {
			return true
		}
		if strings.HasPrefix(trimmed, "package ") {
			return false
		}
	}
	return false
}

func Scan(path string, source []byte) []Finding {
	if isIgnoredPath(path) {
		return nil
	}
	var lines []int
	switch languageOf(path) {
	case goLang:
		if isGeneratedGo(source) {
			return nil
		}
		lines = goCommentLines(source)
	case scriptLang:
		lines = newCLikeLexer(source, scriptRules).commentLines()
	case cssLang:
		lines = newCLikeLexer(source, cssRules).commentLines()
	case sqlLang:
		lines = sqlCommentLines(source)
	case unsupported:
		return nil
	}
	findings := make([]Finding, 0, len(lines))
	for _, line := range lines {
		findings = append(findings, Finding{Path: path, Line: line})
	}
	return findings
}

func goCommentLines(source []byte) []int {
	fileSet := token.NewFileSet()
	file := fileSet.AddFile("", fileSet.Base(), len(source))
	var s scanner.Scanner
	s.Init(file, source, func(token.Position, string) {}, scanner.ScanComments)
	var lines []int
	for {
		position, tok, literal := s.Scan()
		if tok == token.EOF {
			return lines
		}
		if tok == token.COMMENT && !strings.HasPrefix(literal, goDirectivePrefix) {
			lines = append(lines, fileSet.Position(position).Line)
		}
	}
}
